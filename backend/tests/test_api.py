import os
import sys
import tempfile
from fastapi.testclient import TestClient

# Ensure backend root is in sys.path and use an isolated test DB
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

test_db_fd, test_db_path = tempfile.mkstemp(suffix=".db")
os.close(test_db_fd)
os.environ["DATABASE_URL"] = f"sqlite:///{test_db_path}"

from app.main import app  # noqa: E402


def test_full_agriconnect_workflow():
    with TestClient(app) as client:
        # 1. Health check & public stats
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        # 2. Register a new Farmer
        farmer_reg = client.post(
            "/api/auth/register/farmer",
            json={
                "full_name": "Kiran Kumar",
                "mobile_number": "9880098800",
                "email": "kiran.test@agriconnect.ai",
                "password": "Password@123",
                "state": "Karnataka",
                "district": "Mysuru",
                "village": "Nanjangud",
                "preferred_language": "kn",
                "crops_cultivated": "Rice, Banana",
            },
        )
        assert farmer_reg.status_code == 201, farmer_reg.text
        farmer_token = farmer_reg.json()["access_token"]
        farmer_headers = {"Authorization": f"Bearer {farmer_token}"}

        # Verify registration + profile reward points (100 + 150 = 250)
        rewards_res = client.get("/api/rewards", headers=farmer_headers)
        assert rewards_res.status_code == 200
        assert rewards_res.json()["total_points"] == 250

        # 3. Register two Buyers
        buyer1_reg = client.post(
            "/api/auth/register/buyer",
            json={
                "full_name": "Arjun Trader",
                "business_name": "Arjun Agro Mart",
                "mobile_number": "9770097701",
                "email": "arjun.buyer@agriconnect.ai",
                "password": "Password@123",
                "business_type": "Wholesaler",
                "location": "Bengaluru",
            },
        )
        assert buyer1_reg.status_code == 201
        b1_headers = {"Authorization": f"Bearer {buyer1_reg.json()['access_token']}"}

        buyer2_reg = client.post(
            "/api/auth/register/buyer",
            json={
                "full_name": "Meera Exports",
                "business_name": "Meera Food Exports",
                "mobile_number": "9770097702",
                "email": "meera.buyer@agriconnect.ai",
                "password": "Password@123",
                "business_type": "Exporter",
                "location": "Mysuru",
            },
        )
        assert buyer2_reg.status_code == 201
        b2_headers = {"Authorization": f"Bearer {buyer2_reg.json()['access_token']}"}

        # 4. Farmer adds a new agricultural product
        prod_res = client.post(
            "/api/products",
            headers=farmer_headers,
            json={
                "crop_name": "Mysuru Jasmine Rice",
                "category": "Grains",
                "quantity": 20,
                "unit": "quintal",
                "quality": "Premium",
                "harvest_date": "2026-11-25",
                "expected_price": 3200,
                "min_acceptable_price": 2800,
                "location": "Nanjangud, Mysuru",
                "description": "Fresh aromatic paddy harvest.",
                "bidding_hours": 48,
            },
        )
        assert prod_res.status_code == 201, prod_res.text
        product_id = prod_res.json()["id"]

        # Farmer should now have 250 + 50 + 25 = 325 reward points
        assert client.get("/api/rewards", headers=farmer_headers).json()["total_points"] == 325

        # 5. Buyer searches for product
        search_res = client.get("/api/products?search=Jasmine")
        assert search_res.status_code == 200
        assert any(p["id"] == product_id for p in search_res.json())

        # 6. Validation checks on bidding
        # 6a. Farmer cannot bid
        bad_role_bid = client.post("/api/bids", headers=farmer_headers, json={"product_id": product_id, "amount": 2900})
        assert bad_role_bid.status_code == 403

        # 6b. Bid below min acceptable price is rejected
        low_bid = client.post("/api/bids", headers=b1_headers, json={"product_id": product_id, "amount": 2500})
        assert low_bid.status_code == 400

        # 7. Competitive bidding: Buyer 1 places 2900, Buyer 2 outbids at 3050, Buyer 1 raises to 3150
        b1_first = client.post("/api/bids", headers=b1_headers, json={"product_id": product_id, "amount": 2900})
        assert b1_first.status_code == 201

        b2_second = client.post("/api/bids", headers=b2_headers, json={"product_id": product_id, "amount": 3050})
        assert b2_second.status_code == 201

        # Equal or lower bid must fail
        weak_bid = client.post("/api/bids", headers=b1_headers, json={"product_id": product_id, "amount": 3050})
        assert weak_bid.status_code == 400

        b1_raise = client.post("/api/bids", headers=b1_headers, json={"product_id": product_id, "amount": 3150})
        assert b1_raise.status_code == 201
        winning_bid_id = b1_raise.json()["id"]

        # 8. Farmer accepts winning bid -> transaction created & +200 points awarded
        accept_res = client.post(f"/api/bids/{winning_bid_id}/accept", headers=farmer_headers)
        assert accept_res.status_code == 200, accept_res.text
        tx = accept_res.json()
        assert tx["total_amount"] == 20 * 3150
        assert tx["status"] == "completed"

        # 8a. Double acceptance prevented
        dup_accept = client.post(f"/api/bids/{b2_second.json()['id']}/accept", headers=farmer_headers)
        assert dup_accept.status_code == 400

        # 8b. Bidding on closed listing prevented
        closed_bid = client.post("/api/bids", headers=b2_headers, json={"product_id": product_id, "amount": 3500})
        assert closed_bid.status_code == 400

        # Farmer points: 325 + 200 = 525
        assert client.get("/api/rewards", headers=farmer_headers).json()["total_points"] == 525

        # 9. Buyer Wallet add funds & refund simulation
        w_before = client.get("/api/wallet", headers=b1_headers).json()
        assert w_before["balance"] == 100000.0 - (20 * 3150)

        w_topup = client.post("/api/wallet/add-funds", headers=b1_headers, json={"amount": 25000, "payment_method": "UPI Demo"})
        assert w_topup.status_code == 200
        assert w_topup.json()["balance"] == w_before["balance"] + 25000

        # 10. Equipment Marketplace order with reward point redemption
        equip_list = client.get("/api/equipment").json()
        assert len(equip_list) >= 6
        first_equip = equip_list[0]
        order_res = client.post(
            "/api/equipment/orders",
            headers=farmer_headers,
            json={
                "equipment_id": first_equip["id"],
                "quantity": 1,
                "points_to_redeem": 100,
                "shipping_address": "Nanjangud, Mysuru, Karnataka",
            },
        )
        assert order_res.status_code == 201, order_res.text
        assert order_res.json()["points_redeemed"] == 100
        assert client.get("/api/rewards", headers=farmer_headers).json()["total_points"] == 425

        # 11. Market Intelligence & AI Assistant Fallback
        mi_res = client.get("/api/market-intelligence?crop=Rice")
        assert mi_res.status_code == 200
        assert mi_res.json()["selected"]["crop_name"] == "Rice"

        ai_res = client.post(
            "/api/assistant/chat",
            headers=farmer_headers,
            json={"message": "What is the current Rice price?", "language": "kn"},
        )
        assert ai_res.status_code == 200
        assert ai_res.json()["provider"] in ("local-fallback", "gemini", "openai")
        assert len(ai_res.json()["reply"]) > 20

        # 12. Admin login & stats
        admin_login = client.post(
            "/api/auth/login",
            json={"identifier": "admin@agriconnect.ai", "password": "Admin@123", "role": "admin"},
        )
        assert admin_login.status_code == 200
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
        stats_res = client.get("/api/admin/stats", headers=admin_headers)
        assert stats_res.status_code == 200
        assert stats_res.json()["total_transactions"] >= 2

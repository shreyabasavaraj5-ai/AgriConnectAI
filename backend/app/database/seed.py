import json
import os
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.auth.security import hash_password
from app.config.settings import get_settings
from app.database.init_db import init_database
from app.database.session import SessionLocal
from app.models.bidding import Bid, Transaction
from app.models.equipment import EquipmentOrder, EquipmentProduct
from app.models.misc import Notification
from app.models.product import AgriculturalProduct, ProductImage
from app.models.user import BuyerProfile, FarmerProfile, User
from app.services.reward_service import award_points
from app.services.wallet_service import add_funds, debit_wallet

settings = get_settings()

SVG_CARDS = {
    "crop-rice.svg": ("Sona Masoori Rice", "#15803d", "#dcfce7", "🌾", "Mandya Harvest"),
    "crop-tomato.svg": ("Fresh Hybrid Tomatoes", "#dc2626", "#fee2e2", "🍅", "Kolar Farm Grade A"),
    "crop-onion.svg": ("Red Nasik Onions", "#9333ea", "#f3e8ff", "🧅", "Nashik Cured Stock"),
    "crop-wheat.svg": ("Sharbati Golden Wheat", "#ca8a04", "#fef9c3", "🌿", "Indore Sun-Dried"),
    "crop-cotton.svg": ("Long-Staple Cotton", "#0284c7", "#e0f2fe", "☁️", "Raichur Boll Grade"),
    "crop-sugarcane.svg": ("High-Brix Sugarcane", "#16a34a", "#ecfdf5", "🎋", "Belagavi Cane Belt"),
    "equip-seeds.svg": ("Hybrid Paddy & Veg Seeds", "#15803d", "#dcfce7", "🌱", "Certified High Yield"),
    "equip-fertilizer.svg": ("Organic Bio-NPK Kit", "#0f766e", "#ccfbf1", "🧪", "Soil Health Booster"),
    "equip-irrigation.svg": ("Solar Drip Irrigation Kit", "#0369a1", "#e0f2fe", "💧", "60% Water Saving"),
    "equip-tools.svg": ("Battery Knapsack Sprayer", "#b45309", "#fef3c7", "🛠️", "16L Precision Nozzle"),
    "equip-tractor.svg": ("Mini Power Tiller 7HP", "#b91c1c", "#fee2e2", "🚜", "Multi-Crop Rotary"),
    "equip-sensor.svg": ("Smart Soil Moisture Kit", "#4338ca", "#e0e7ff", "📡", "IoT Field Probe"),
}


def generate_local_svg_assets():
    img_dir = os.path.join("static", "images")
    os.makedirs(img_dir, exist_ok=True)
    for filename, (title, fg, bg, emoji, subtitle) in SVG_CARDS.items():
        path = os.path.join(img_dir, filename)
        if not os.path.exists(path):
            svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{bg}"/>
      <stop offset="100%" stop-color="#ffffff"/>
    </linearGradient>
  </defs>
  <rect width="640" height="400" rx="24" fill="url(#g)"/>
  <circle cx="540" cy="80" r="95" fill="{fg}" opacity="0.10"/>
  <circle cx="90" cy="340" r="110" fill="{fg}" opacity="0.08"/>
  <rect x="44" y="44" width="160" height="34" rx="17" fill="{fg}" opacity="0.14"/>
  <text x="124" y="66" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="{fg}" text-anchor="middle">AgriConnect AI</text>
  <text x="320" y="185" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif" font-size="88" text-anchor="middle">{emoji}</text>
  <text x="320" y="265" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#111827" text-anchor="middle">{title}</text>
  <text x="320" y="305" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="500" fill="{fg}" text-anchor="middle">{subtitle}</text>
</svg>'''
            with open(path, "w", encoding="utf-8") as f:
                f.write(svg)


def seed_database(db: Session):
    generate_local_svg_assets()

    # Check if already seeded
    if db.query(User).count() > 0:
        return

    now = datetime.now(timezone.utc)

    # 1. Admin User
    admin = User(
        full_name="AgriConnect Administrator",
        email=settings.ADMIN_EMAIL,
        mobile_number="9000000001",
        password_hash=hash_password(settings.ADMIN_PASSWORD),
        role="admin",
        preferred_language="en",
        is_active=True,
    )
    db.add(admin)

    # 2. Demo Farmers
    farmer1 = User(
        full_name="Ramesh Gowda",
        email="farmer@agriconnect.ai",
        mobile_number="9845011223",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        preferred_language="kn",
        is_active=True,
    )
    farmer2 = User(
        full_name="Sunita Deshmukh",
        email="sunita.farmer@agriconnect.ai",
        mobile_number="9823044556",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        preferred_language="mr",
        is_active=True,
    )
    farmer3 = User(
        full_name="Harpreet Singh",
        email="harpreet.farmer@agriconnect.ai",
        mobile_number="9815077889",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        preferred_language="hi",
        is_active=True,
    )
    db.add_all([farmer1, farmer2, farmer3])
    db.flush()

    db.add_all([
        FarmerProfile(
            user_id=farmer1.id,
            state="Karnataka",
            district="Mandya",
            village="Maddur",
            crops_cultivated="Rice, Sugarcane, Tomato",
            farm_size_acres="6.5",
            bio="Third-generation paddy & vegetable grower using drip irrigation.",
            profile_completed=True,
        ),
        FarmerProfile(
            user_id=farmer2.id,
            state="Maharashtra",
            district="Nashik",
            village="Niphad",
            crops_cultivated="Onion, Tomato, Grapes",
            farm_size_acres="8.0",
            bio="Certified quality onion & horticulture farmer.",
            profile_completed=True,
        ),
        FarmerProfile(
            user_id=farmer3.id,
            state="Madhya Pradesh",
            district="Indore",
            village="Sanwer",
            crops_cultivated="Wheat, Cotton, Soybean",
            farm_size_acres="12.0",
            bio="Producing Sharbati wheat and long-staple cotton.",
            profile_completed=True,
        ),
    ])

    # 3. Demo Buyers
    buyer1 = User(
        full_name="Vikram Mehta",
        email="buyer@agriconnect.ai",
        mobile_number="9900112233",
        password_hash=hash_password("Buyer@123"),
        role="buyer",
        preferred_language="en",
        is_active=True,
    )
    buyer2 = User(
        full_name="Ananya Agro Exports",
        email="ananya.buyer@agriconnect.ai",
        mobile_number="9900223344",
        password_hash=hash_password("Buyer@123"),
        role="buyer",
        preferred_language="hi",
        is_active=True,
    )
    db.add_all([buyer1, buyer2])
    db.flush()

    db.add_all([
        BuyerProfile(
            user_id=buyer1.id,
            business_name="GreenBasket Wholesale Mandis",
            business_type="Wholesaler",
            location="Bengaluru, Karnataka",
            gst_or_license="29AABCG1234F1Z5",
        ),
        BuyerProfile(
            user_id=buyer2.id,
            business_name="Deccan Harvest Exports Pvt Ltd",
            business_type="Exporter",
            location="Pune, Maharashtra",
            gst_or_license="27AABCD5678K1Z2",
        ),
    ])
    db.flush()

    # Fund buyer wallets
    add_funds(db, buyer1.id, 350000.0, "Demo Opening Balance")
    add_funds(db, buyer2.id, 420000.0, "Demo Opening Balance")

    # Award initial registration + profile completion points to farmers
    for f in [farmer1, farmer2, farmer3]:
        award_points(db, f.id, "registration", "registration", "Welcome bonus for registering on AgriConnect AI.")
        award_points(db, f.id, "profile_completed", "profile_completed", "Completed verified farmer profile details.")

    # 4. Seed Agricultural Products
    products_data = [
        {
            "farmer": farmer1,
            "crop_name": "Sona Masoori Rice",
            "category": "Grains",
            "quantity": 45.0,
            "unit": "quintal",
            "quality": "Premium",
            "harvest_date": (now - timedelta(days=6)).strftime("%Y-%m-%d"),
            "expected_price": 2950.0,
            "min_acceptable_price": 2650.0,
            "location": "Maddur, Mandya, Karnataka",
            "latitude": 12.5844,
            "longitude": 77.0439,
            "description": "Freshly milled aged Sona Masoori paddy, low moisture (<12%), zero broken stones, ready for immediate loading.",
            "img": "/static/images/crop-rice.svg",
            "hours": 96,
            "status": "open",
        },
        {
            "farmer": farmer1,
            "crop_name": "Hybrid Red Tomato",
            "category": "Vegetables",
            "quantity": 30.0,
            "unit": "quintal",
            "quality": "Grade A",
            "harvest_date": (now - timedelta(days=1)).strftime("%Y-%m-%d"),
            "expected_price": 2800.0,
            "min_acceptable_price": 2300.0,
            "location": "Mandya, Karnataka",
            "latitude": 12.5218,
            "longitude": 76.8951,
            "description": "Firm, bright-red Grade A tomatoes packed in 25kg ventilated crates. Ideal for supermarket chains and wholesale mandis.",
            "img": "/static/images/crop-tomato.svg",
            "hours": 48,
            "status": "open",
        },
        {
            "farmer": farmer2,
            "crop_name": "Nashik Red Onion",
            "category": "Vegetables",
            "quantity": 60.0,
            "unit": "quintal",
            "quality": "Grade A",
            "harvest_date": (now - timedelta(days=10)).strftime("%Y-%m-%d"),
            "expected_price": 2750.0,
            "min_acceptable_price": 2400.0,
            "location": "Niphad, Nashik, Maharashtra",
            "latitude": 20.0772,
            "longitude": 74.1086,
            "description": "Well-cured dry skin red onions (45mm-65mm size), stored in ventilated chawls with 4+ month shelf life.",
            "img": "/static/images/crop-onion.svg",
            "hours": 120,
            "status": "open",
        },
        {
            "farmer": farmer3,
            "crop_name": "Sharbati Golden Wheat",
            "category": "Grains",
            "quantity": 80.0,
            "unit": "quintal",
            "quality": "Organic",
            "harvest_date": (now - timedelta(days=14)).strftime("%Y-%m-%d"),
            "expected_price": 2700.0,
            "min_acceptable_price": 2450.0,
            "location": "Sanwer, Indore, Madhya Pradesh",
            "latitude": 22.9718,
            "longitude": 75.8261,
            "description": "Naturally grown Sharbati wheat with high protein & sweet aroma, cleaned and bagged in 50kg jute sacks.",
            "img": "/static/images/crop-wheat.svg",
            "hours": 144,
            "status": "open",
        },
        {
            "farmer": farmer3,
            "crop_name": "Long-Staple Cotton",
            "category": "Cash Crops",
            "quantity": 25.0,
            "unit": "quintal",
            "quality": "Premium",
            "harvest_date": (now - timedelta(days=8)).strftime("%Y-%m-%d"),
            "expected_price": 7600.0,
            "min_acceptable_price": 7150.0,
            "location": "Indore, Madhya Pradesh",
            "latitude": 22.7196,
            "longitude": 75.8577,
            "description": "Clean hand-picked long-staple cotton lint with 30mm+ staple length and low trash content.",
            "img": "/static/images/crop-cotton.svg",
            "hours": 72,
            "status": "open",
        },
        {
            "farmer": farmer1,
            "crop_name": "High-Brix Sugarcane",
            "category": "Cash Crops",
            "quantity": 18.0,
            "unit": "tonne",
            "quality": "Grade A",
            "harvest_date": (now - timedelta(days=12)).strftime("%Y-%m-%d"),
            "expected_price": 3650.0,
            "min_acceptable_price": 3400.0,
            "location": "Maddur, Mandya, Karnataka",
            "latitude": 12.5844,
            "longitude": 77.0439,
            "description": "High-sucrose CO-86032 variety cane harvested clean for jaggery units & mills.",
            "img": "/static/images/crop-sugarcane.svg",
            "hours": 72,
            "status": "closed",
        },
    ]

    created_products = []
    for pd in products_data:
        prod = AgriculturalProduct(
            farmer_id=pd["farmer"].id,
            crop_name=pd["crop_name"],
            category=pd["category"],
            quantity=pd["quantity"],
            unit=pd["unit"],
            quality=pd["quality"],
            harvest_date=pd["harvest_date"],
            expected_price=pd["expected_price"],
            min_acceptable_price=pd["min_acceptable_price"],
            current_highest_bid=0.0,
            location=pd["location"],
            latitude=pd["latitude"],
            longitude=pd["longitude"],
            description=pd["description"],
            status=pd["status"],
            bidding_ends_at=now + timedelta(hours=pd["hours"]),
        )
        db.add(prod)
        db.flush()
        db.add(ProductImage(product_id=prod.id, image_url=pd["img"], is_primary=True))
        award_points(
            db,
            pd["farmer"].id,
            "product_listed",
            f"product_listed_{prod.id}",
            f"Listed {prod.crop_name} ({prod.quantity} {prod.unit}) in marketplace.",
        )
        award_points(
            db,
            pd["farmer"].id,
            "accurate_listing",
            f"accurate_listing_{prod.id}",
            f"Provided verified quality, photo, and harvest date for {prod.crop_name}.",
        )
        created_products.append(prod)

    # 5. Seed Competitive Bids on open listings
    rice, tomato, onion, wheat, cotton, cane = created_products

    b1 = Bid(product_id=rice.id, buyer_id=buyer2.id, amount=2780.0, status="outbid", message="Pickup within 24 hrs from Mandya.")
    b2 = Bid(product_id=rice.id, buyer_id=buyer1.id, amount=2890.0, status="active", message="Immediate wallet settlement available.")
    rice.current_highest_bid = 2890.0

    b3 = Bid(product_id=tomato.id, buyer_id=buyer1.id, amount=2620.0, status="active", message="Need 30 quintals in Bengaluru tonight.")
    tomato.current_highest_bid = 2620.0

    b4 = Bid(product_id=onion.id, buyer_id=buyer1.id, amount=2520.0, status="outbid", message="Good size grading.")
    b5 = Bid(product_id=onion.id, buyer_id=buyer2.id, amount=2680.0, status="active", message="Export grade order, ready to settle.")
    onion.current_highest_bid = 2680.0

    b6 = Bid(product_id=wheat.id, buyer_id=buyer2.id, amount=2610.0, status="active", message="Interested in full 80 quintal lot.")
    wheat.current_highest_bid = 2610.0

    # Closed deal on Sugarcane so transactions & analytics are populated immediately
    b7 = Bid(product_id=cane.id, buyer_id=buyer1.id, amount=3580.0, status="accepted", message="Direct mill transport arranged.")
    db.add_all([b1, b2, b3, b4, b5, b6, b7])
    db.flush()

    cane.winning_bid_id = b7.id
    cane.current_highest_bid = 3580.0
    total_cane = round(3580.0 * cane.quantity, 2)
    debit_wallet(db, buyer1.id, total_cane, f"Crop purchase: {cane.crop_name} ({cane.quantity} {cane.unit})", "TXN-DEMO0001")
    demo_tx = Transaction(
        product_id=cane.id,
        bid_id=b7.id,
        farmer_id=farmer1.id,
        buyer_id=buyer1.id,
        crop_name=cane.crop_name,
        quantity=cane.quantity,
        unit=cane.unit,
        price_per_unit=3580.0,
        total_amount=total_cane,
        status="completed",
        payment_method="wallet",
        receipt_number="TXN-DEMO0001",
    )
    db.add(demo_tx)
    db.flush()
    award_points(
        db,
        farmer1.id,
        "transaction_completed",
        f"transaction_completed_{demo_tx.id}",
        f"Completed sale of {cane.crop_name} ({cane.quantity} {cane.unit}).",
    )

    # 6. Seed Agricultural Equipment Catalog
    equipment_items = [
        EquipmentProduct(
            name="Kaveri Hybrid Paddy Seeds (25 kg Bag)",
            category="Seeds",
            description="High-yielding, drought-tolerant hybrid paddy seeds with 94% germination guarantee and disease resistance.",
            price=2400.0,
            discount_percent=15.0,
            company_sponsor="Kaveri AgriTech Seeds",
            sponsor_offer="15% Farmer Subsidy + Free Soil Testing Voucher",
            image_url="/static/images/equip-seeds.svg",
            stock=120,
            rating=4.8,
            max_reward_points_redeemable=300,
            specs_json=json.dumps({"Weight": "25 kg", "Duration": "125-130 days", "Germination": "94%", "Yield": "28-32 quintal/acre"}),
        ),
        EquipmentProduct(
            name="IFFCO Nano Bio-NPK & Micronutrient Pack",
            category="Fertilizers",
            description="Complete balanced bio-fertilizer combo for flowering, root development, and soil organic carbon enrichment.",
            price=1850.0,
            discount_percent=12.0,
            company_sponsor="GreenEarth BioSciences",
            sponsor_offer="12% Co-op Discount + Free Agronomist Call",
            image_url="/static/images/equip-fertilizer.svg",
            stock=200,
            rating=4.7,
            max_reward_points_redeemable=250,
            specs_json=json.dumps({"Coverage": "2 Acres", "Composition": "N-P-K + Zn + Boron", "Type": "Eco-Organic", "Shelf Life": "24 Months"}),
        ),
        EquipmentProduct(
            name="Jain Solar Drip Irrigation Kit (1 Acre)",
            category="Irrigation Equipment",
            description="Complete 1-acre drip irrigation setup with inline drippers, filter unit, pressure gauge, and UV-stabilized laterals.",
            price=14500.0,
            discount_percent=20.0,
            company_sponsor="Jain Micro-Irrigation",
            sponsor_offer="20% Partner Rebate + 5-Year Lateral Warranty",
            image_url="/static/images/equip-irrigation.svg",
            stock=35,
            rating=4.9,
            max_reward_points_redeemable=500,
            specs_json=json.dumps({"Coverage": "1 Acre", "Water Saved": "Up to 60%", "Flow Rate": "4 LPH", "Warranty": "5 Years"}),
        ),
        EquipmentProduct(
            name="Neptune 16L Battery Knapsack Sprayer",
            category="Farming Tools",
            description="Heavy-duty 12V lithium battery sprayer with dual pump pressure control and 4 brass precision nozzles.",
            price=3900.0,
            discount_percent=10.0,
            company_sponsor="Neptune Agro Tools",
            sponsor_offer="10% Farmer Discount + Free Extra Lance",
            image_url="/static/images/equip-tools.svg",
            stock=65,
            rating=4.6,
            max_reward_points_redeemable=300,
            specs_json=json.dumps({"Tank": "16 Liters", "Battery": "12V 12Ah", "Runtime": "4-5 Hours", "Weight": "5.2 kg"}),
        ),
        EquipmentProduct(
            name="Mahindra 7HP Mini Power Tiller & Weeder",
            category="Tractors & Machinery",
            description="Compact 7HP diesel rotary tiller engineered for inter-cultivation, orchard weeding, and wet/dry land prep.",
            price=48000.0,
            discount_percent=8.0,
            company_sponsor="Mahindra Farm Machinery",
            sponsor_offer="8% Direct Farmer Offer + First Service Free",
            image_url="/static/images/equip-tractor.svg",
            stock=14,
            rating=4.8,
            max_reward_points_redeemable=500,
            specs_json=json.dumps({"Engine": "7 HP 4-Stroke", "Tilling Width": "90 cm", "Fuel Tank": "3.6 L", "Warranty": "2 Years"}),
        ),
        EquipmentProduct(
            name="AgriSense Soil Moisture & pH Digital Probe",
            category="Agricultural Accessories",
            description="Portable 4-in-1 soil pH, moisture, temperature, and sunlight meter to schedule irrigation scientifically.",
            price=1600.0,
            discount_percent=15.0,
            company_sponsor="AgriSense India",
            sponsor_offer="15% Launch Offer for Verified Farmers",
            image_url="/static/images/equip-sensor.svg",
            stock=90,
            rating=4.5,
            max_reward_points_redeemable=200,
            specs_json=json.dumps({"Metrics": "pH, Moisture, Temp, Lux", "Display": "Backlit LCD", "Probe": "200mm Alloy", "Battery": "9V Included"}),
        ),
    ]
    db.add_all(equipment_items)
    db.flush()

    # Sample equipment order
    db.add(
        EquipmentOrder(
            user_id=farmer1.id,
            equipment_id=equipment_items[0].id,
            quantity=1,
            unit_price=2040.0,
            points_redeemed=0,
            discount_amount=360.0,
            final_amount=2040.0,
            status="delivered",
            shipping_address="Maddur, Mandya, Karnataka",
            order_number="ORD-DEMO1001",
        )
    )

    db.add_all([
        Notification(
            user_id=farmer1.id,
            title="Active Bids Waiting!",
            message="Your Sona Masoori Rice has a top bid of Rs. 2,890/quintal from GreenBasket Wholesale Mandis.",
            notif_type="bid",
            link="/farmer/bidding",
        ),
        Notification(
            user_id=buyer1.id,
            title="You Hold the Highest Bid",
            message="You are currently leading on Sona Masoori Rice at Rs. 2,890/quintal.",
            notif_type="bid",
            link="/buyer/bids",
        ),
    ])

    db.commit()


if __name__ == "__main__":
    init_database()
    session = SessionLocal()
    try:
        seed_database(session)
        print("Database initialized and seeded successfully.")
    finally:
        session.close()

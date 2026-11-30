from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from app.models.product import AgriculturalProduct
from app.models.bidding import Transaction


SIMULATED_CROP_MARKETS: Dict[str, dict] = {
    "Rice": {
        "unit": "quintal",
        "msp_reference": 2300,
        "demand_indicator": "High",
        "demand_score": 86,
        "trend_direction": "up",
        "price_change_pct": 6.4,
        "history": [
            {"month": "Jun", "simulated_price": 2480, "demand_index": 74},
            {"month": "Jul", "simulated_price": 2540, "demand_index": 77},
            {"month": "Aug", "simulated_price": 2610, "demand_index": 80},
            {"month": "Sep", "simulated_price": 2680, "demand_index": 82},
            {"month": "Oct", "simulated_price": 2760, "demand_index": 85},
            {"month": "Nov", "simulated_price": 2840, "demand_index": 86},
        ],
        "markets": [
            {"market": "Mandya APMC, Karnataka", "state": "Karnataka", "price": 2890, "demand": "High", "lat": 12.5218, "lng": 76.8951},
            {"market": "Yeshwanthpur Mandi, Bengaluru", "state": "Karnataka", "price": 2960, "demand": "Very High", "lat": 13.0285, "lng": 77.5409},
            {"market": "Guntur Grain Market, AP", "state": "Andhra Pradesh", "price": 2820, "demand": "High", "lat": 16.3067, "lng": 80.4365},
            {"market": "Thanjavur Paddy Mandi, TN", "state": "Tamil Nadu", "price": 2790, "demand": "Moderate", "lat": 10.7870, "lng": 79.1378},
            {"market": "Karnal Anaj Mandi, Haryana", "state": "Haryana", "price": 2910, "demand": "High", "lat": 29.6857, "lng": 76.9905},
        ],
    },
    "Wheat": {
        "unit": "quintal",
        "msp_reference": 2275,
        "demand_indicator": "Steady High",
        "demand_score": 81,
        "trend_direction": "up",
        "price_change_pct": 4.2,
        "history": [
            {"month": "Jun", "simulated_price": 2380, "demand_index": 72},
            {"month": "Jul", "simulated_price": 2410, "demand_index": 73},
            {"month": "Aug", "simulated_price": 2445, "demand_index": 75},
            {"month": "Sep", "simulated_price": 2490, "demand_index": 78},
            {"month": "Oct", "simulated_price": 2540, "demand_index": 80},
            {"month": "Nov", "simulated_price": 2595, "demand_index": 81},
        ],
        "markets": [
            {"market": "Indore Krishi Upaj Mandi, MP", "state": "Madhya Pradesh", "price": 2650, "demand": "Very High", "lat": 22.7196, "lng": 75.8577},
            {"market": "Khanna Grain Market, Punjab", "state": "Punjab", "price": 2580, "demand": "High", "lat": 30.7056, "lng": 76.2220},
            {"market": "Kota Mandi, Rajasthan", "state": "Rajasthan", "price": 2540, "demand": "Moderate", "lat": 25.2138, "lng": 75.8648},
            {"market": "Dharwad APMC, Karnataka", "state": "Karnataka", "price": 2610, "demand": "High", "lat": 15.4589, "lng": 75.0078},
        ],
    },
    "Tomato": {
        "unit": "quintal",
        "msp_reference": 1400,
        "demand_indicator": "Very High",
        "demand_score": 92,
        "trend_direction": "up",
        "price_change_pct": 12.8,
        "history": [
            {"month": "Jun", "simulated_price": 1850, "demand_index": 76},
            {"month": "Jul", "simulated_price": 2200, "demand_index": 84},
            {"month": "Aug", "simulated_price": 2100, "demand_index": 81},
            {"month": "Sep", "simulated_price": 2350, "demand_index": 86},
            {"month": "Oct", "simulated_price": 2520, "demand_index": 89},
            {"month": "Nov", "simulated_price": 2740, "demand_index": 92},
        ],
        "markets": [
            {"market": "Kolar APMC, Karnataka", "state": "Karnataka", "price": 2820, "demand": "Very High", "lat": 13.1362, "lng": 78.1291},
            {"market": "Madanapalle Market, AP", "state": "Andhra Pradesh", "price": 2760, "demand": "Very High", "lat": 13.5503, "lng": 78.5029},
            {"market": "Nashik Vegetable Mandi, MH", "state": "Maharashtra", "price": 2680, "demand": "High", "lat": 19.9975, "lng": 73.7898},
            {"market": "Azadpur Mandi, Delhi", "state": "Delhi", "price": 2950, "demand": "Very High", "lat": 28.7076, "lng": 77.1773},
        ],
    },
    "Onion": {
        "unit": "quintal",
        "msp_reference": 1600,
        "demand_indicator": "High",
        "demand_score": 88,
        "trend_direction": "up",
        "price_change_pct": 9.1,
        "history": [
            {"month": "Jun", "simulated_price": 1920, "demand_index": 70},
            {"month": "Jul", "simulated_price": 2080, "demand_index": 75},
            {"month": "Aug", "simulated_price": 2250, "demand_index": 79},
            {"month": "Sep", "simulated_price": 2410, "demand_index": 83},
            {"month": "Oct", "simulated_price": 2580, "demand_index": 86},
            {"month": "Nov", "simulated_price": 2690, "demand_index": 88},
        ],
        "markets": [
            {"market": "Lasalgaon APMC, Nashik", "state": "Maharashtra", "price": 2780, "demand": "Very High", "lat": 20.1456, "lng": 74.2398},
            {"market": "Hubballi Onion Market, Karnataka", "state": "Karnataka", "price": 2660, "demand": "High", "lat": 15.3647, "lng": 75.1240},
            {"market": "Pune Gultekdi Market, MH", "state": "Maharashtra", "price": 2740, "demand": "High", "lat": 18.4967, "lng": 73.8698},
            {"market": "Mahuva APMC, Gujarat", "state": "Gujarat", "price": 2610, "demand": "Moderate", "lat": 21.0913, "lng": 71.7622},
        ],
    },
    "Cotton": {
        "unit": "quintal",
        "msp_reference": 7121,
        "demand_indicator": "Moderate-High",
        "demand_score": 79,
        "trend_direction": "up",
        "price_change_pct": 3.5,
        "history": [
            {"month": "Jun", "simulated_price": 6980, "demand_index": 71},
            {"month": "Jul", "simulated_price": 7050, "demand_index": 73},
            {"month": "Aug", "simulated_price": 7180, "demand_index": 74},
            {"month": "Sep", "simulated_price": 7290, "demand_index": 76},
            {"month": "Oct", "simulated_price": 7380, "demand_index": 78},
            {"month": "Nov", "simulated_price": 7460, "demand_index": 79},
        ],
        "markets": [
            {"market": "Rajkot Cotton Mandi, Gujarat", "state": "Gujarat", "price": 7580, "demand": "High", "lat": 22.3039, "lng": 70.8022},
            {"market": "Adilabad Cotton Yard, Telangana", "state": "Telangana", "price": 7420, "demand": "High", "lat": 19.6641, "lng": 78.5320},
            {"market": "Raichur APMC, Karnataka", "state": "Karnataka", "price": 7490, "demand": "Moderate-High", "lat": 16.2120, "lng": 77.3439},
            {"market": "Akola Cotton Market, MH", "state": "Maharashtra", "price": 7390, "demand": "Moderate", "lat": 20.7002, "lng": 77.0082},
        ],
    },
    "Sugarcane": {
        "unit": "tonne",
        "msp_reference": 3400,
        "demand_indicator": "Stable",
        "demand_score": 75,
        "trend_direction": "stable",
        "price_change_pct": 2.1,
        "history": [
            {"month": "Jun", "simulated_price": 3350, "demand_index": 70},
            {"month": "Jul", "simulated_price": 3380, "demand_index": 71},
            {"month": "Aug", "simulated_price": 3420, "demand_index": 72},
            {"month": "Sep", "simulated_price": 3460, "demand_index": 74},
            {"month": "Oct", "simulated_price": 3490, "demand_index": 74},
            {"month": "Nov", "simulated_price": 3540, "demand_index": 75},
        ],
        "markets": [
            {"market": "Belagavi Sugar Belt, Karnataka", "state": "Karnataka", "price": 3620, "demand": "High", "lat": 15.8497, "lng": 74.4977},
            {"market": "Kolhapur Cane Zone, MH", "state": "Maharashtra", "price": 3590, "demand": "High", "lat": 16.7050, "lng": 74.2433},
            {"market": "Muzaffarnagar Cane Mandi, UP", "state": "Uttar Pradesh", "price": 3510, "demand": "Moderate", "lat": 29.4727, "lng": 77.7085},
            {"market": "Erode Cane Cooperative, TN", "state": "Tamil Nadu", "price": 3550, "demand": "Moderate", "lat": 11.3410, "lng": 77.7172},
        ],
    },
}


def get_market_intelligence(db: Session, crop: Optional[str] = None) -> dict:
    # Compute verified live prices from AgriConnect database listings and completed transactions
    live_products = db.query(AgriculturalProduct).all()
    live_txs = db.query(Transaction).all()

    crop_summaries = []
    for crop_name, data in SIMULATED_CROP_MARKETS.items():
        matching_listings = [p for p in live_products if crop_name.lower() in p.crop_name.lower()]
        matching_txs = [t for t in live_txs if crop_name.lower() in t.crop_name.lower()]

        verified_live_avg = None
        if matching_txs:
            verified_live_avg = round(sum(t.price_per_unit for t in matching_txs) / len(matching_txs), 2)
        elif matching_listings:
            bids_or_expected = [
                p.current_highest_bid if p.current_highest_bid > 0 else p.expected_price
                for p in matching_listings
            ]
            verified_live_avg = round(sum(bids_or_expected) / len(bids_or_expected), 2)

        latest_sim_price = data["history"][-1]["simulated_price"]
        best_market = max(data["markets"], key=lambda m: m["price"])

        crop_summaries.append({
            "crop_name": crop_name,
            "unit": data["unit"],
            "simulated_sample_price": latest_sim_price,
            "verified_live_platform_price": verified_live_avg,
            "live_listings_count": len(matching_listings),
            "live_completed_deals": len(matching_txs),
            "msp_reference": data["msp_reference"],
            "demand_indicator": data["demand_indicator"],
            "demand_score": data["demand_score"],
            "trend_direction": data["trend_direction"],
            "price_change_pct": data["price_change_pct"],
            "recommended_market": best_market["market"],
            "recommended_market_price": best_market["price"],
            "history": data["history"],
            "markets": data["markets"],
        })

    selected_crop_data = None
    if crop:
        for item in crop_summaries:
            if item["crop_name"].lower() == crop.strip().lower():
                selected_crop_data = item
                break

    return {
        "disclaimer": (
            "Market benchmark prices & 6-month historical series are clearly labeled simulated sample datasets "
            "for demonstration. 'Verified Live Platform Price' reflects real listings and closed transactions in AgriConnect AI."
        ),
        "crops": crop_summaries,
        "selected": selected_crop_data or crop_summaries[0],
    }


def recommend_selling_markets(
    db: Session,
    crop_name: str,
    location: str = "",
    quantity: float = 10.0,
) -> dict:
    matched_key = None
    for key in SIMULATED_CROP_MARKETS.keys():
        if key.lower() in crop_name.lower() or crop_name.lower() in key.lower():
            matched_key = key
            break

    if not matched_key:
        matched_key = "Rice"

    crop_info = SIMULATED_CROP_MARKETS[matched_key]
    sorted_markets = sorted(crop_info["markets"], key=lambda m: m["price"], reverse=True)

    loc_lower = location.lower()
    recommendations = []
    for idx, m in enumerate(sorted_markets):
        local_bonus = 1 if (loc_lower and (loc_lower in m["market"].lower() or loc_lower in m["state"].lower())) else 0
        estimated_gross = round(m["price"] * quantity, 2)
        reason = (
            f"Top price realization (Rs. {m['price']}/{crop_info['unit']}) with {m['demand']} buyer demand."
            if idx == 0
            else f"Strong regional alternative with {m['demand']} demand."
        )
        if local_bonus:
            reason += " Close to your registered location (lower transport cost)."

        recommendations.append({
            "rank": idx + 1,
            "market": m["market"],
            "state": m["state"],
            "simulated_price": m["price"],
            "unit": crop_info["unit"],
            "demand": m["demand"],
            "estimated_gross_value": estimated_gross,
            "local_match": bool(local_bonus),
            "reason": reason,
            "lat": m["lat"],
            "lng": m["lng"],
        })

    # Also inspect live platform bids for this crop
    live_listings = (
        db.query(AgriculturalProduct)
        .filter(AgriculturalProduct.crop_name.ilike(f"%{matched_key}%"), AgriculturalProduct.status == "open")
        .all()
    )

    return {
        "crop_analyzed": matched_key,
        "input_location": location or "India",
        "quantity": quantity,
        "unit": crop_info["unit"],
        "demand_indicator": crop_info["demand_indicator"],
        "live_platform_open_listings": len(live_listings),
        "recommendations": recommendations,
        "data_source": "Simulated Mandi Benchmark + Live AgriConnect Listings",
    }

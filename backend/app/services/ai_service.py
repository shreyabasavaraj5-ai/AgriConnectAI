from typing import List, Optional
import httpx
from sqlalchemy.orm import Session
from app.config.settings import get_settings
from app.models.bidding import Bid
from app.models.equipment import EquipmentProduct
from app.models.product import AgriculturalProduct
from app.models.rewards import RewardPoints
from app.models.user import User
from app.services.market_service import SIMULATED_CROP_MARKETS, recommend_selling_markets

settings = get_settings()

LANGUAGE_NAMES = {
    "en": "English",
    "kn": "Kannada",
    "hi": "Hindi",
    "te": "Telugu",
    "ta": "Tamil",
    "ml": "Malayalam",
    "mr": "Marathi",
    "bn": "Bengali",
    "gu": "Gujarati",
    "pa": "Punjabi",
    "or": "Odia",
    "as": "Assamese",
    "ur": "Urdu",
    "ne": "Nepali",
    "sa": "Sanskrit",
    "kok": "Konkani",
    "mai": "Maithili",
    "doi": "Dogri",
    "ks": "Kashmiri",
    "sd": "Sindhi",
    "mni": "Manipuri",
    "brx": "Bodo",
    "sat": "Santali",
}

SUGGESTED_QUESTIONS = {
    "en": [
        "What is the current Rice and Tomato market price?",
        "Which market gives the best price for my crops?",
        "How does live bidding work on AgriConnect AI?",
        "Compare my active bids and tell me what to do",
        "How do I earn and redeem farmer reward points?",
        "Show available agricultural equipment offers",
    ],
    "kn": [
        "ಅಕ್ಕಿ ಮತ್ತು ಟೊಮೆಟೊ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಎಷ್ಟು?",
        "ನನ್ನ ಬೆಳೆಗೆ ಉತ್ತಮ ಬೆಲೆ ಸಿಗುವ ಮಾರುಕಟ್ಟೆ ಯಾವುದು?",
        "ಲೈವ್ ಬಿಡ್ಡಿಂಗ್ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ?",
        "ರೈತ ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳನ್ನು ಹೇಗೆ ಗಳಿಸುವುದು?",
    ],
    "hi": [
        "चावल और टमाटर का वर्तमान बाजार भाव क्या है?",
        "मेरी फसल के लिए सबसे अच्छा बाजार कौन सा है?",
        "AgriConnect AI पर लाइव बोली कैसे काम करती है?",
        "किसान रिवॉर्ड पॉइंट्स कैसे कमाएं और उपयोग करें?",
    ],
    "te": [
        "బియ్యం మరియు టమోటా మార్కెట్ ధర ఎంత?",
        "నా పంటలకు మంచి ధర వచ్చే మార్కెట్ ఏది?",
        "లైవ్ బిడ్డింగ్ ఎలా పనిచేస్తుంది?",
    ],
    "ta": [
        "அரிசி மற்றும் தக்காளி சந்தை விலை என்ன?",
        "என் பயிர்களுக்கு சிறந்த விலை தரும் சந்தை எது?",
        "நேரடி ஏலம் எவ்வாறு செயல்படுகிறது?",
    ],
    "ml": [
        "അരിയുടെയും തക്കാളിയുടെയും വിപണി വില എത്രയാണ്?",
        "തത്സമയ ലേലം എങ്ങനെയാണ് പ്രവർത്തിക്കുന്നത്?",
    ],
    "mr": [
        "तांदूळ आणि टोमॅटोचा सध्याचा बाजारभाव काय आहे?",
        "लाईव्ह बोली प्रक्रिया कशी काम करते?",
    ],
    "bn": [
        "চাল ও টমেটোর বর্তমান বাজার দর কত?",
        "লাইভ বিডিং কীভাবে কাজ করে?",
    ],
}


def _build_live_context(db: Session, user: Optional[User]) -> str:
    open_products = db.query(AgriculturalProduct).filter(AgriculturalProduct.status == "open").limit(10).all()
    equipment_count = db.query(EquipmentProduct).count()
    lines = [
        f"Open marketplace listings: {len(open_products)}.",
        f"Equipment catalog items: {equipment_count}.",
    ]
    for p in open_products[:5]:
        lines.append(
            f"- Listing #{p.id}: {p.crop_name} ({p.quantity} {p.unit}, {p.quality}) in {p.location} | "
            f"Expected Rs.{p.expected_price}, Highest Bid Rs.{p.current_highest_bid}"
        )
    if user:
        lines.append(f"Current user: {user.full_name} (role={user.role}).")
        if user.role == "farmer":
            rp = db.query(RewardPoints).filter(RewardPoints.farmer_id == user.id).first()
            pts = rp.total_points if rp else 0
            lines.append(f"Farmer reward points balance: {pts} pts.")
            my_products = db.query(AgriculturalProduct).filter(AgriculturalProduct.farmer_id == user.id).all()
            for mp in my_products[:5]:
                bids = db.query(Bid).filter(Bid.product_id == mp.id).order_by(Bid.amount.desc()).all()
                lines.append(
                    f"User's listing #{mp.id} ({mp.crop_name}, {mp.status}): {len(bids)} bids, highest Rs.{mp.current_highest_bid}."
                )
    return "\n".join(lines)


async def _call_gemini(prompt: str) -> Optional[str]:
    if not settings.GEMINI_API_KEY:
        return None
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                url,
                json={"contents": [{"parts": [{"text": prompt}]}]},
            )
            if resp.status_code == 200:
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
    except Exception:
        return None
    return None


async def _call_openai(system_prompt: str, user_message: str) -> Optional[str]:
    if not settings.OPENAI_API_KEY:
        return None
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": "gpt-4o-mini",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_message},
                    ],
                    "temperature": 0.5,
                },
            )
            if resp.status_code == 200:
                return resp.json()["choices"][0]["message"]["content"]
    except Exception:
        return None
    return None


def _local_localized_prefix(lang: str) -> dict:
    prefixes = {
        "kn": {
            "price_hdr": "ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮಾಹಿತಿ (AgriConnect AI):",
            "bid_hdr": "ಲೈವ್ ಬಿಡ್ಡಿಂಗ್ ಮಾರ್ಗದರ್ಶಿ:",
            "reward_hdr": "ರೈತ ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳು:",
            "equip_hdr": "ಕೃಷಿ ಉಪಕರಣಗಳ ಮಾರುಕಟ್ಟೆ:",
            "market_hdr": "ಉತ್ತಮ ಮಾರುಕಟ್ಟೆ ಶಿಫಾರಸು:",
            "default": "ನಮಸ್ಕಾರ! ನಾನು Agri AI Assistant. ಬೆಳೆ ಬೆಲೆಗಳು, ಲೈವ್ ಬಿಡ್ಡಿಂಗ್, ಉತ್ತಮ ಮಾರುಕಟ್ಟೆ, ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳು ಮತ್ತು ಕೃಷಿ ಉಪಕರಣಗಳ ಬಗ್ಗೆ ನಾನು ನಿಮಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.",
        },
        "hi": {
            "price_hdr": "बाजार भाव जानकारी (AgriConnect AI):",
            "bid_hdr": "लाइव बोली (Bidding) मार्गदर्शन:",
            "reward_hdr": "किसान रिवॉर्ड पॉइंट्स:",
            "equip_hdr": "कृषि उपकरण बाज़ार:",
            "market_hdr": "सर्वोत्तम बाजार सुझाव:",
            "default": "नमस्ते! मैं Agri AI Assistant हूँ। मैं आपको फसल के भाव, लाइव बोली, उपयुक्त मंडी, रिवॉर्ड पॉइंट्स और कृषि उपकरण खोजने में मदद कर सकता हूँ।",
        },
        "te": {
            "price_hdr": "మార్కెట్ ధరల సమాచారం (AgriConnect AI):",
            "bid_hdr": "లైవ్ బిడ్డింగ్ మార్గదర్శి:",
            "reward_hdr": "రైతు రివార్డ్ పాయింట్లు:",
            "equip_hdr": "వ్యవసాయ పరికరాల మార్కెట్:",
            "market_hdr": "ఉత్తమ మార్కెట్ సూచన:",
            "default": "నమస్కారం! నేను Agri AI Assistant. పంట ధరలు, లైవ్ బిడ్డింగ్, సరైన మార్కెట్, రివార్డ్ పాయింట్లు మరియు వ్యవసాయ పరికరాల గురించి మీకు సహాయం చేస్తాను.",
        },
        "ta": {
            "price_hdr": "சந்தை விலை தகவல் (AgriConnect AI):",
            "bid_hdr": "நேரடி ஏல வழிகாட்டி:",
            "reward_hdr": "விவசாயி வெகுமதி புள்ளிகள்:",
            "equip_hdr": "வேளாண் உபகரண சந்தை:",
            "market_hdr": "சிறந்த சந்தை பரிந்துரை:",
            "default": "வணக்கம்! நான் Agri AI Assistant. பயிர் விலைகள், நேரடி ஏலம், சிறந்த சந்தை, வெகுமதி புள்ளிகள் மற்றும் வேளாண் உபகரணங்கள் குறித்து உதவ தயாராக உள்ளேன்.",
        },
        "ml": {
            "price_hdr": "വിപണി വില വിവരങ്ങൾ (AgriConnect AI):",
            "bid_hdr": "തത്സമയ ലേല സഹായി:",
            "reward_hdr": "കർഷക റിവാർഡ് പോയിന്റുകൾ:",
            "equip_hdr": "കാർഷിക ഉപകരണ വിപണി:",
            "market_hdr": "മികച്ച വിപണി നിർദ്ദേശം:",
            "default": "നമസ്കാരം! ഞാൻ Agri AI Assistant ആണ്. വിള വിലകൾ, തത്സമയ ലേലം, മികച്ച വിപണി, റിവാർഡ് പോയിന്റുകൾ എന്നിവയെക്കുറിച്ച് ഞാൻ സഹായിക്കാം.",
        },
        "mr": {
            "price_hdr": "बाजारभाव माहिती (AgriConnect AI):",
            "bid_hdr": "लाईव्ह बोली मार्गदर्शन:",
            "reward_hdr": "शेतकरी रिवॉर्ड पॉइंट्स:",
            "equip_hdr": "कृषी उपकरणे बाजारपेठ:",
            "market_hdr": "सर्वोत्तम बाजार शिफारस:",
            "default": "नमस्कार! मी Agri AI Assistant आहे. पीक बाजारभाव, लाईव्ह बोली, योग्य बाजारपेठ, रिवॉर्ड पॉइंट्स आणि कृषी उपकरणांबद्दल मी मदत करू शकतो.",
        },
        "bn": {
            "price_hdr": "বাজার দর তথ্য (AgriConnect AI):",
            "bid_hdr": "লাইভ বিডিং গাইড:",
            "reward_hdr": "কৃষক রিওয়ার্ড পয়েন্ট:",
            "equip_hdr": "কৃষি সরঞ্জাম বাজার:",
            "market_hdr": "সেরা বাজারের পরামর্শ:",
            "default": "নমস্কার! আমি Agri AI Assistant। ফসলের দাম, লাইভ বিডিং, উপযুক্ত বাজার, রিওয়ার্ড পয়েন্ট এবং কৃষি সরঞ্জাম সম্পর্কে আমি সাহায্য করতে পারি।",
        },
    }
    return prefixes.get(lang, {
        "price_hdr": "Market Price Intelligence (AgriConnect AI):",
        "bid_hdr": "Live Bidding Guide & Bid Comparison:",
        "reward_hdr": "Farmer Loyalty Reward Points:",
        "equip_hdr": "Agricultural Equipment Marketplace:",
        "market_hdr": "Recommended Selling Markets:",
        "default": "Hello! I am Agri AI Assistant. I can help you check crop prices, compare live bids, choose profitable mandis, track reward points, find farming equipment, and navigate AgriConnect AI.",
    })


def _generate_fallback_reply(db: Session, user: Optional[User], message: str, language: str) -> str:
    msg = message.lower()
    loc = _local_localized_prefix(language)

    # Check if asking about specific crop prices
    matched_crops = [c for c in SIMULATED_CROP_MARKETS.keys() if c.lower() in msg]
    if any(k in msg for k in ["price", "rate", "cost", "msp", "ಬೆಲೆ", "भाव", "ధర", "விலை", "വില", "दर", "দাম"]) or matched_crops:
        targets = matched_crops or ["Rice", "Wheat", "Tomato", "Onion"]
        lines = [loc["price_hdr"]]
        for crop in targets:
            info = SIMULATED_CROP_MARKETS[crop]
            latest = info["history"][-1]["simulated_price"]
            best = max(info["markets"], key=lambda m: m["price"])
            lines.append(
                f"• {crop}: Simulated sample benchmark Rs. {latest}/{info['unit']} "
                f"(MSP Ref: Rs. {info['msp_reference']}, Trend: {info['trend_direction']} +{info['price_change_pct']}%). "
                f"Top mandi: {best['market']} at Rs. {best['price']}/{info['unit']} ({best['demand']} demand)."
            )
        lines.append("Tip: Visit 'Market Intelligence' in your dashboard to view 6-month trend charts and live verified AgriConnect deal averages.")
        return "\n".join(lines)

    # Check if asking to compare bids or bidding process
    if any(k in msg for k in ["bid", "offer", "auction", "ಬಿಡ್", "ಬೆಲೆ", "बोली", "బిడ్", "ஏலம்", "ലേലം", "বিড"]):
        lines = [loc["bid_hdr"]]
        if user and user.role == "farmer":
            my_products = db.query(AgriculturalProduct).filter(AgriculturalProduct.farmer_id == user.id).all()
            if my_products:
                for p in my_products[:3]:
                    bids = db.query(Bid).filter(Bid.product_id == p.id).order_by(Bid.amount.desc()).all()
                    if bids:
                        top = bids[0]
                        lines.append(
                            f"• Your {p.crop_name} ({p.quantity} {p.unit}): {len(bids)} bids received. "
                            f"Best bid is Rs. {top.amount:,.2f}/{p.unit} (Total value Rs. {top.amount * p.quantity:,.2f}) vs your expected Rs. {p.expected_price:,.2f}."
                        )
                    else:
                        lines.append(f"• Your {p.crop_name}: No bids yet (Min acceptable Rs. {p.min_acceptable_price:,.2f}/{p.unit}).")
        lines.append("How Live Bidding Works: 1) List crop with expected & minimum price -> 2) Buyers bid above minimum in real time -> 3) Compare offers in 'Live Bidding' -> 4) Click 'Accept Best Bid' to close the deal and earn +200 reward points!")
        return "\n".join(lines)

    # Check if asking about best market / selling opportunity
    if any(k in msg for k in ["market", "mandi", "sell", "where", "opportunity", "ಮಾರುಕಟ್ಟೆ", "मंडी", "बाजार", "మార్కెట్", "சந்தை"]):
        crop_to_check = matched_crops[0] if matched_crops else "Rice"
        user_loc = ""
        if user and user.farmer_profile:
            user_loc = user.farmer_profile.state
        rec = recommend_selling_markets(db, crop_to_check, user_loc, 10)
        lines = [f"{loc['market_hdr']} ({rec['crop_analyzed']})"]
        for r in rec["recommendations"][:3]:
            lines.append(f"{r['rank']}. {r['market']} — Rs. {r['simulated_price']}/{r['unit']} ({r['demand']} demand). {r['reason']}")
        return "\n".join(lines)

    # Check if asking about reward points
    if any(k in msg for k in ["reward", "point", "loyalty", "redeem", "ರಿವಾರ್ಡ್", "रिवॉर्ड", "రివార్డ్", "புள்ளி"]):
        lines = [loc["reward_hdr"]]
        if user and user.role == "farmer":
            rp = db.query(RewardPoints).filter(RewardPoints.farmer_id == user.id).first()
            pts = rp.total_points if rp else 0
            lines.append(f"Your current available balance: {pts} points.")
        lines.append("Earn Points: Registration (+100), Profile Completion (+150), Listing Crop (+50), Accurate Listing (+25), Completed Sale (+200). Redeem points for discounts on Seeds, Fertilizers & Irrigation tools in the Equipment Marketplace!")
        return "\n".join(lines)

    # Check if asking about equipment
    if any(k in msg for k in ["equipment", "seed", "fertilizer", "tractor", "irrigation", "tool", "ಉಪಕರಣ", "उपकरण", "పరికరాలు"]):
        items = db.query(EquipmentProduct).limit(4).all()
        lines = [loc["equip_hdr"]]
        for it in items:
            disc_price = round(it.price * (1 - it.discount_percent / 100), 2)
            lines.append(f"• {it.name} ({it.category}) — Rs. {disc_price:,.0f} ({it.discount_percent:.0f}% farmer discount, sponsor: {it.company_sponsor}, up to {it.max_reward_points_redeemable} pts redeemable).")
        return "\n".join(lines)

    # Check if asking about navigation / how to use platform / agriculture tips
    if any(k in msg for k in ["help", "navigate", "how", "crop", "soil", "water", "irrigation", "fertilizer", "ಸಹಾಯ", "मदद"]):
        return (
            f"{loc['default']}\n"
            "• Farmers: Use 'Add New Product' to list produce, 'Live Bidding' to accept top buyer bids, 'Market Intelligence' for mandi forecasts, and 'Rewards' to redeem points.\n"
            "• Buyers: Browse the Marketplace, filter by crop/location/quality, place or raise bids in real time, and manage funds in 'My Wallet'.\n"
            "• Agriculture Tip: Harvest at optimal moisture, grade cleanly (Premium / Grade A), and upload clear crop photos to attract 15-20% higher buyer bids!"
        )

    # Default helpful summary with live stats
    open_count = db.query(AgriculturalProduct).filter(AgriculturalProduct.status == "open").count()
    return (
        f"{loc['default']}\n\n"
        f"Live Snapshot: There are currently {open_count} active crop auctions open on AgriConnect AI. "
        "Ask me about 'Rice price', 'Best market for Tomato', 'Compare my bids', 'Reward points', or 'Equipment offers'!"
    )


async def generate_assistant_reply(
    db: Session,
    user: Optional[User],
    message: str,
    language: str = "en",
) -> tuple[str, str, List[str]]:
    lang_label = LANGUAGE_NAMES.get(language, "English")
    live_ctx = _build_live_context(db, user)
    system_prompt = (
        f"You are Agri AI Assistant for AgriConnect AI, a direct farmer-to-buyer bidding platform. "
        f"Reply concisely, warmly, and practically in {lang_label} (language code: {language}). "
        f"Distinguish simulated sample mandi prices from verified AgriConnect live platform data. "
        f"Never invent private user data. Current platform context:\n{live_ctx}"
    )

    reply = None
    provider = "local-fallback"

    if settings.GEMINI_API_KEY:
        reply = await _call_gemini(f"{system_prompt}\n\nUser question: {message}")
        if reply:
            provider = "gemini"

    if not reply and settings.OPENAI_API_KEY:
        reply = await _call_openai(system_prompt, message)
        if reply:
            provider = "openai"

    if not reply:
        reply = _generate_fallback_reply(db, user, message, language)
        provider = "local-fallback"

    suggestions = SUGGESTED_QUESTIONS.get(language, SUGGESTED_QUESTIONS["en"])
    return reply, provider, suggestions

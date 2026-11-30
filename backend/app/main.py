import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.api import (
    admin,
    ai_assistant,
    auth,
    bids,
    equipment,
    market_intelligence,
    notifications,
    products,
    rewards,
    transactions,
    wallet,
    ws,
)
from app.config.settings import get_settings
from app.database.init_db import init_database
from app.database.seed import seed_database
from app.database.session import SessionLocal

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Intelligent Farmer-to-Market Direct Trading and Live Bidding Platform",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(os.path.join("static", "images"), exist_ok=True)

app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")
app.mount("/static", StaticFiles(directory="static"), name="static")

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(bids.router)
app.include_router(transactions.router)
app.include_router(wallet.router)
app.include_router(rewards.router)
app.include_router(equipment.router)
app.include_router(market_intelligence.router)
app.include_router(ai_assistant.router)
app.include_router(notifications.router)
app.include_router(admin.router)
app.include_router(ws.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "ai_provider": "gemini" if settings.GEMINI_API_KEY else ("openai" if settings.OPENAI_API_KEY else "local-fallback"),
    }


@app.get("/api/public/stats")
def public_impact_stats():
    from app.models.bidding import Bid, Transaction
    from app.models.product import AgriculturalProduct
    from app.models.user import User
    from sqlalchemy import func

    db = SessionLocal()
    try:
        farmers = db.query(User).filter(User.role == "farmer").count()
        buyers = db.query(User).filter(User.role == "buyer").count()
        listings = db.query(AgriculturalProduct).count()
        open_listings = db.query(AgriculturalProduct).filter(AgriculturalProduct.status == "open").count()
        bids_count = db.query(Bid).count()
        tx_count = db.query(Transaction).count()
        trade_vol = db.query(func.coalesce(func.sum(Transaction.total_amount), 0.0)).scalar() or 0.0
        return {
            "farmers": farmers,
            "buyers": buyers,
            "listings": listings,
            "open_listings": open_listings,
            "bids": bids_count,
            "transactions": tx_count,
            "trade_volume": round(float(trade_vol), 2),
        }
    finally:
        db.close()

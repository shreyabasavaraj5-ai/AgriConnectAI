from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.services.market_service import get_market_intelligence, recommend_selling_markets

router = APIRouter(prefix="/api/market-intelligence", tags=["AI Market Intelligence"])


@router.get("")
def market_intelligence_overview(
    crop: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return get_market_intelligence(db, crop=crop)


@router.get("/recommend")
def market_recommendation(
    crop_name: str = Query(default="Rice"),
    location: str = Query(default=""),
    quantity: float = Query(default=10.0, gt=0),
    db: Session = Depends(get_db),
):
    return recommend_selling_markets(db, crop_name=crop_name, location=location, quantity=quantity)

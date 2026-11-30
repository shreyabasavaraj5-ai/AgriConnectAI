from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class BidCreateRequest(BaseModel):
    product_id: int
    amount: float = Field(..., gt=0)
    message: Optional[str] = Field(default="", max_length=300)


class BidOut(BaseModel):
    id: int
    product_id: int
    buyer_id: int
    buyer_name: str
    business_name: Optional[str] = None
    buyer_location: Optional[str] = None
    crop_name: Optional[str] = None
    product_unit: Optional[str] = None
    product_quantity: Optional[float] = None
    product_status: Optional[str] = None
    current_highest_bid: Optional[float] = None
    amount: float
    status: str
    message: Optional[str] = ""
    created_at: datetime
    updated_at: datetime


class TransactionOut(BaseModel):
    id: int
    product_id: int
    bid_id: int
    farmer_id: int
    buyer_id: int
    farmer_name: str
    buyer_name: str
    buyer_business: Optional[str] = None
    crop_name: str
    quantity: float
    unit: str
    price_per_unit: float
    total_amount: float
    status: str
    payment_method: str
    receipt_number: str
    created_at: datetime

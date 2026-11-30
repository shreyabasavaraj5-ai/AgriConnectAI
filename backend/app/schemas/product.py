from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, model_validator


class ProductImageOut(BaseModel):
    id: int
    image_url: str
    is_primary: bool

    model_config = {"from_attributes": True}


class ProductCreate(BaseModel):
    crop_name: str = Field(..., min_length=2, max_length=120)
    category: str = Field(default="Grains", max_length=60)
    quantity: float = Field(..., gt=0)
    unit: str = Field(default="quintal")
    quality: str = Field(default="Grade A")
    harvest_date: str = Field(..., min_length=4, max_length=30)
    expected_price: float = Field(..., gt=0)
    min_acceptable_price: float = Field(..., gt=0)
    location: str = Field(..., min_length=2, max_length=160)
    latitude: Optional[float] = 12.9716
    longitude: Optional[float] = 77.5946
    description: str = Field(default="", max_length=2000)
    bidding_hours: int = Field(default=72, ge=1, le=720)
    image_url: Optional[str] = None

    @model_validator(mode="after")
    def validate_prices(self):
        if self.min_acceptable_price > self.expected_price:
            raise ValueError("Minimum acceptable price cannot exceed expected price.")
        if self.unit not in ("kg", "quintal", "tonne"):
            raise ValueError("Unit must be one of: kg, quintal, tonne.")
        return self


class ProductUpdate(BaseModel):
    crop_name: Optional[str] = None
    quantity: Optional[float] = Field(default=None, gt=0)
    quality: Optional[str] = None
    expected_price: Optional[float] = Field(default=None, gt=0)
    min_acceptable_price: Optional[float] = Field(default=None, gt=0)
    location: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class FarmerSummaryOut(BaseModel):
    id: int
    full_name: str
    mobile_number: str
    district: Optional[str] = None
    state: Optional[str] = None
    village: Optional[str] = None


class BidSummaryInProduct(BaseModel):
    id: int
    buyer_id: int
    buyer_name: str
    business_name: Optional[str] = None
    amount: float
    status: str
    message: Optional[str] = ""
    created_at: datetime


class ProductOut(BaseModel):
    id: int
    farmer_id: int
    crop_name: str
    category: str
    quantity: float
    unit: str
    quality: str
    harvest_date: str
    expected_price: float
    min_acceptable_price: float
    current_highest_bid: float
    location: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    description: str
    status: str
    bidding_ends_at: datetime
    winning_bid_id: Optional[int] = None
    created_at: datetime
    images: List[ProductImageOut] = []
    farmer: Optional[FarmerSummaryOut] = None
    bid_count: int = 0
    highest_bidder_name: Optional[str] = None
    bids: List[BidSummaryInProduct] = []

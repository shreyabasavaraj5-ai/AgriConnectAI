from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class EquipmentOut(BaseModel):
    id: int
    name: str
    category: str
    description: str
    price: float
    discount_percent: float
    discounted_price: float
    company_sponsor: str
    sponsor_offer: Optional[str] = ""
    image_url: str
    stock: int
    rating: float
    max_reward_points_redeemable: int
    specs_json: str


class EquipmentCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    category: str = Field(..., min_length=2, max_length=80)
    description: str = Field(..., min_length=5)
    price: float = Field(..., gt=0)
    discount_percent: float = Field(default=0.0, ge=0, le=80)
    company_sponsor: str = Field(default="AgriConnect Partner", max_length=120)
    sponsor_offer: str = Field(default="", max_length=200)
    image_url: str = Field(default="/static/images/equip-tools.svg")
    stock: int = Field(default=50, ge=0)
    max_reward_points_redeemable: int = Field(default=200, ge=0)


class EquipmentOrderRequest(BaseModel):
    equipment_id: int
    quantity: int = Field(default=1, ge=1, le=50)
    points_to_redeem: int = Field(default=0, ge=0)
    shipping_address: str = Field(..., min_length=5, max_length=255)


class EquipmentOrderOut(BaseModel):
    id: int
    equipment_id: int
    equipment_name: str
    equipment_image: str
    quantity: int
    unit_price: float
    points_redeemed: int
    discount_amount: float
    final_amount: float
    status: str
    shipping_address: str
    order_number: str
    created_at: datetime

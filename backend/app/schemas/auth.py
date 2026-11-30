from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class FarmerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    mobile_number: str = Field(..., min_length=8, max_length=20)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=100)
    state: str = Field(..., min_length=2, max_length=80)
    district: str = Field(..., min_length=2, max_length=80)
    village: str = Field(..., min_length=2, max_length=100)
    preferred_language: str = Field(default="en", max_length=15)
    crops_cultivated: str = Field(default="", max_length=300)
    farm_size_acres: Optional[str] = ""

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return v


class BuyerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    business_name: str = Field(..., min_length=2, max_length=160)
    mobile_number: str = Field(..., min_length=8, max_length=20)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=100)
    business_type: str = Field(..., min_length=2, max_length=80)
    location: str = Field(..., min_length=2, max_length=160)
    preferred_language: str = Field(default="en", max_length=15)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return v


class LoginRequest(BaseModel):
    identifier: str = Field(..., description="Email or mobile number")
    password: str = Field(..., min_length=1)
    role: Optional[str] = Field(default=None, description="Optional expected role filter")


class FarmerProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    preferred_language: Optional[str] = None
    crops_cultivated: Optional[str] = None
    farm_size_acres: Optional[str] = None
    bio: Optional[str] = None


class BuyerProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    business_name: Optional[str] = None
    business_type: Optional[str] = None
    location: Optional[str] = None
    preferred_language: Optional[str] = None


class FarmerProfileOut(BaseModel):
    state: str
    district: str
    village: str
    crops_cultivated: str
    farm_size_acres: Optional[str] = ""
    bio: Optional[str] = ""
    profile_completed: bool

    model_config = {"from_attributes": True}


class BuyerProfileOut(BaseModel):
    business_name: str
    business_type: str
    location: str

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    mobile_number: str
    role: str
    preferred_language: str
    is_active: bool
    created_at: datetime
    farmer_profile: Optional[FarmerProfileOut] = None
    buyer_profile: Optional[BuyerProfileOut] = None

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

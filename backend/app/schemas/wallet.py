from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class WalletAddFundsRequest(BaseModel):
    amount: float = Field(..., gt=0, le=10000000)
    payment_method: str = Field(default="UPI / NetBanking Simulation", max_length=80)


class WalletRefundRequest(BaseModel):
    transaction_id: Optional[int] = None
    amount: Optional[float] = Field(default=None, gt=0)
    reason: str = Field(default="Demo refund simulation", max_length=200)


class WalletTransactionOut(BaseModel):
    id: int
    amount: float
    tx_type: str
    status: str
    description: str
    reference_id: Optional[str] = None
    receipt_code: str
    created_at: datetime

    model_config = {"from_attributes": True}


class WalletOut(BaseModel):
    id: int
    user_id: int
    balance: float
    low_balance_alert: bool
    updated_at: datetime
    transactions: List[WalletTransactionOut] = []


class RewardHistoryOut(BaseModel):
    id: int
    points: int
    action_type: str
    activity_key: str
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}


class RewardsDashboardOut(BaseModel):
    total_points: int
    earned_points: int
    redeemed_points: int
    history: List[RewardHistoryOut] = []

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database.session import Base
from app.models.user import utcnow


class RewardPoints(Base):
    __tablename__ = "reward_points"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    total_points = Column(Integer, default=0, nullable=False)
    earned_points = Column(Integer, default=0, nullable=False)
    redeemed_points = Column(Integer, default=0, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    farmer = relationship("User", back_populates="reward_points")


class RewardHistory(Base):
    __tablename__ = "reward_history"
    __table_args__ = (
        UniqueConstraint("farmer_id", "activity_key", name="uq_farmer_activity_reward"),
    )

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    points = Column(Integer, nullable=False)  # positive for earned, negative for redeemed
    action_type = Column(String(60), nullable=False)  # registration, profile_completed, product_listed, transaction_completed, accurate_listing, redeemed
    activity_key = Column(String(120), nullable=False)  # unique per qualifying activity
    description = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

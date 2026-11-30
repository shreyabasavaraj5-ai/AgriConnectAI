from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from app.database.session import Base
from app.models.user import utcnow


class EquipmentProduct(Base):
    __tablename__ = "equipment_products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    category = Column(String(80), nullable=False, index=True)  # Seeds, Fertilizers, Farming Tools, Irrigation Equipment, Tractors & Machinery, Accessories
    description = Column(Text, nullable=False)
    price = Column(Float, nullable=False)
    discount_percent = Column(Float, default=0.0, nullable=False)
    company_sponsor = Column(String(120), default="AgriConnect Partner", nullable=False)
    sponsor_offer = Column(String(200), default="", nullable=True)
    image_url = Column(String(500), nullable=False)
    stock = Column(Integer, default=50, nullable=False)
    rating = Column(Float, default=4.5, nullable=False)
    max_reward_points_redeemable = Column(Integer, default=200, nullable=False)
    specs_json = Column(Text, default="{}", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    orders = relationship("EquipmentOrder", back_populates="equipment")


class EquipmentOrder(Base):
    __tablename__ = "equipment_orders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    equipment_id = Column(Integer, ForeignKey("equipment_products.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    unit_price = Column(Float, nullable=False)
    points_redeemed = Column(Integer, default=0, nullable=False)
    discount_amount = Column(Float, default=0.0, nullable=False)
    final_amount = Column(Float, nullable=False)
    status = Column(String(30), default="confirmed", nullable=False)
    shipping_address = Column(String(255), nullable=False)
    order_number = Column(String(60), unique=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="equipment_orders")
    equipment = relationship("EquipmentProduct", back_populates="orders")

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from app.database.session import Base
from app.models.user import utcnow


class AgriculturalProduct(Base):
    __tablename__ = "agricultural_products"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_name = Column(String(120), nullable=False, index=True)
    category = Column(String(60), default="Grains", nullable=False)
    quantity = Column(Float, nullable=False)
    unit = Column(String(20), nullable=False, default="quintal")  # kg, quintal, tonne
    quality = Column(String(50), nullable=False, default="Grade A")  # Premium, Grade A, Grade B, Organic
    harvest_date = Column(String(30), nullable=False)
    expected_price = Column(Float, nullable=False)  # per unit in INR
    min_acceptable_price = Column(Float, nullable=False)  # per unit in INR
    current_highest_bid = Column(Float, default=0.0, nullable=False)
    location = Column(String(160), nullable=False, index=True)
    latitude = Column(Float, default=12.9716, nullable=True)
    longitude = Column(Float, default=77.5946, nullable=True)
    description = Column(Text, default="", nullable=False)
    status = Column(String(20), default="open", nullable=False, index=True)  # open, closed, cancelled
    bidding_ends_at = Column(DateTime(timezone=True), nullable=False)
    winning_bid_id = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    farmer = relationship("User", back_populates="products")
    images = relationship("ProductImage", back_populates="product", cascade="all, delete-orphan")
    bids = relationship("Bid", back_populates="product", cascade="all, delete-orphan", order_by="desc(Bid.amount)")
    transaction = relationship("Transaction", back_populates="product", uselist=False, cascade="all, delete-orphan")


class ProductImage(Base):
    __tablename__ = "product_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("agricultural_products.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url = Column(String(500), nullable=False)
    is_primary = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    product = relationship("AgriculturalProduct", back_populates="images")

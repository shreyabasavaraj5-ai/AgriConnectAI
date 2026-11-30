import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session
from app.auth.dependencies import require_role
from app.config.settings import get_settings
from app.database.session import get_db
from app.models.bidding import Bid
from app.models.product import AgriculturalProduct, ProductImage
from app.models.user import User
from app.schemas.product import (
    BidSummaryInProduct,
    FarmerSummaryOut,
    ProductCreate,
    ProductImageOut,
    ProductOut,
    ProductUpdate,
)
from app.services.reward_service import award_points
from app.websockets.manager import ws_manager

router = APIRouter(prefix="/api/products", tags=["Agricultural Products"])
settings = get_settings()

DEFAULT_CROP_IMAGES = {
    "rice": "/static/images/crop-rice.svg",
    "paddy": "/static/images/crop-rice.svg",
    "tomato": "/static/images/crop-tomato.svg",
    "onion": "/static/images/crop-onion.svg",
    "wheat": "/static/images/crop-wheat.svg",
    "cotton": "/static/images/crop-cotton.svg",
    "sugarcane": "/static/images/crop-sugarcane.svg",
}


def _guess_default_image(crop_name: str) -> str:
    lower = crop_name.lower()
    for key, url in DEFAULT_CROP_IMAGES.items():
        if key in lower:
            return url
    return "/static/images/crop-rice.svg"


def serialize_product(db: Session, p: AgriculturalProduct, include_bids: bool = True) -> ProductOut:
    farmer_user = p.farmer
    fp = farmer_user.farmer_profile if farmer_user else None
    farmer_summary = (
        FarmerSummaryOut(
            id=farmer_user.id,
            full_name=farmer_user.full_name,
            mobile_number=farmer_user.mobile_number,
            district=fp.district if fp else None,
            state=fp.state if fp else None,
            village=fp.village if fp else None,
        )
        if farmer_user
        else None
    )

    bids_sorted = sorted(p.bids, key=lambda b: b.amount, reverse=True)
    highest_bidder_name = None
    if bids_sorted:
        top_buyer = bids_sorted[0].buyer
        if top_buyer:
            highest_bidder_name = (
                top_buyer.buyer_profile.business_name
                if top_buyer.buyer_profile
                else top_buyer.full_name
            )

    bid_list = []
    if include_bids:
        for b in bids_sorted:
            b_user = b.buyer
            bid_list.append(
                BidSummaryInProduct(
                    id=b.id,
                    buyer_id=b.buyer_id,
                    buyer_name=b_user.full_name if b_user else "Buyer",
                    business_name=b_user.buyer_profile.business_name if (b_user and b_user.buyer_profile) else None,
                    amount=b.amount,
                    status=b.status,
                    message=b.message or "",
                    created_at=b.created_at,
                )
            )

    return ProductOut(
        id=p.id,
        farmer_id=p.farmer_id,
        crop_name=p.crop_name,
        category=p.category,
        quantity=p.quantity,
        unit=p.unit,
        quality=p.quality,
        harvest_date=p.harvest_date,
        expected_price=p.expected_price,
        min_acceptable_price=p.min_acceptable_price,
        current_highest_bid=p.current_highest_bid,
        location=p.location,
        latitude=p.latitude,
        longitude=p.longitude,
        description=p.description,
        status=p.status,
        bidding_ends_at=p.bidding_ends_at,
        winning_bid_id=p.winning_bid_id,
        created_at=p.created_at,
        images=[ProductImageOut.model_validate(img) for img in p.images],
        farmer=farmer_summary,
        bid_count=len(bids_sorted),
        highest_bidder_name=highest_bidder_name,
        bids=bid_list,
    )


@router.get("", response_model=List[ProductOut])
def list_products(
    search: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    quality: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    min_quantity: Optional[float] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(AgriculturalProduct)
    if search:
        query = query.filter(AgriculturalProduct.crop_name.ilike(f"%{search.strip()}%"))
    if location:
        query = query.filter(AgriculturalProduct.location.ilike(f"%{location.strip()}%"))
    if quality and quality != "All":
        query = query.filter(AgriculturalProduct.quality == quality)
    if category and category != "All":
        query = query.filter(AgriculturalProduct.category == category)
    if min_quantity is not None and min_quantity > 0:
        query = query.filter(AgriculturalProduct.quantity >= min_quantity)
    if status_filter and status_filter != "all":
        query = query.filter(AgriculturalProduct.status == status_filter)

    products = query.order_by(AgriculturalProduct.created_at.desc()).all()
    return [serialize_product(db, p) for p in products]


@router.get("/my-listings", response_model=List[ProductOut])
def get_my_products(
    current_user: User = Depends(require_role("farmer")),
    db: Session = Depends(get_db),
):
    products = (
        db.query(AgriculturalProduct)
        .filter(AgriculturalProduct.farmer_id == current_user.id)
        .order_by(AgriculturalProduct.created_at.desc())
        .all()
    )
    return [serialize_product(db, p) for p in products]


@router.get("/{product_id}", response_model=ProductOut)
def get_product_detail(product_id: int, db: Session = Depends(get_db)):
    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return serialize_product(db, product)


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
async def create_product(
    payload: ProductCreate,
    current_user: User = Depends(require_role("farmer")),
    db: Session = Depends(get_db),
):
    bidding_ends = datetime.now(timezone.utc) + timedelta(hours=payload.bidding_hours)
    product = AgriculturalProduct(
        farmer_id=current_user.id,
        crop_name=payload.crop_name.strip(),
        category=payload.category.strip(),
        quantity=payload.quantity,
        unit=payload.unit,
        quality=payload.quality,
        harvest_date=payload.harvest_date,
        expected_price=payload.expected_price,
        min_acceptable_price=payload.min_acceptable_price,
        current_highest_bid=0.0,
        location=payload.location.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        description=payload.description.strip(),
        status="open",
        bidding_ends_at=bidding_ends,
    )
    db.add(product)
    db.flush()

    image_url = payload.image_url or _guess_default_image(payload.crop_name)
    db.add(ProductImage(product_id=product.id, image_url=image_url, is_primary=True))

    award_points(
        db,
        farmer_id=current_user.id,
        action_type="product_listed",
        activity_key=f"product_listed_{product.id}",
        description=f"Listed {product.crop_name} ({product.quantity} {product.unit}) in the marketplace.",
    )
    if payload.description.strip() and payload.harvest_date.strip():
        award_points(
            db,
            farmer_id=current_user.id,
            action_type="accurate_listing",
            activity_key=f"accurate_listing_{product.id}",
            description=f"Provided complete quality, harvest date, and description for {product.crop_name}.",
        )

    db.commit()
    db.refresh(product)

    serialized = serialize_product(db, product)
    await ws_manager.broadcast_marketplace({
        "event": "product_created",
        "product": serialized.model_dump(mode="json"),
    })
    return serialized


@router.post("/{product_id}/image", response_model=ProductOut)
def upload_product_image(
    product_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(require_role("farmer", "admin")),
    db: Session = Depends(get_db),
):
    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    if product.farmer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to upload image for this product.")

    ext = os.path.splitext(file.filename or "crop.png")[1].lower()
    if ext not in (".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported image format. Use PNG, JPG, WEBP, or SVG.")

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    filename = f"prod_{product.id}_{uuid.uuid4().hex[:8]}{ext}"
    filepath = os.path.join(settings.UPLOAD_DIR, filename)

    content = file.file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image size must be under 5MB.")

    with open(filepath, "wb") as f:
        f.write(content)

    # Set existing images as secondary and add uploaded image as primary
    for existing_img in product.images:
        existing_img.is_primary = False
    db.add(ProductImage(product_id=product.id, image_url=f"/uploads/{filename}", is_primary=True))
    db.commit()
    db.refresh(product)
    return serialize_product(db, product)


@router.put("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    current_user: User = Depends(require_role("farmer", "admin")),
    db: Session = Depends(get_db),
):
    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    if product.farmer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    for field in ("crop_name", "quantity", "quality", "expected_price", "min_acceptable_price", "location", "description", "status"):
        val = getattr(payload, field)
        if val is not None:
            setattr(product, field, val)

    db.commit()
    db.refresh(product)
    return serialize_product(db, product)


@router.delete("/{product_id}", status_code=status.HTTP_200_OK)
def delete_product(
    product_id: int,
    current_user: User = Depends(require_role("farmer", "admin")),
    db: Session = Depends(get_db),
):
    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    if product.farmer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    if product.winning_bid_id is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot delete a product with a completed winning transaction.")

    db.delete(product)
    db.commit()
    return {"message": "Product listing removed successfully."}

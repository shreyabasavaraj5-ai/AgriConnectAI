from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.auth.dependencies import require_role
from app.database.session import get_db
from app.models.bidding import Bid
from app.models.product import AgriculturalProduct
from app.models.user import User
from app.schemas.bidding import BidCreateRequest, BidOut, TransactionOut
from app.services.bidding_service import accept_bid_for_product, place_or_increase_bid, reject_bid_for_product
from app.websockets.manager import ws_manager

router = APIRouter(prefix="/api/bids", tags=["Live Bidding"])


def serialize_bid(b: Bid) -> BidOut:
    buyer = b.buyer
    product = b.product
    return BidOut(
        id=b.id,
        product_id=b.product_id,
        buyer_id=b.buyer_id,
        buyer_name=buyer.full_name if buyer else "Buyer",
        business_name=buyer.buyer_profile.business_name if (buyer and buyer.buyer_profile) else None,
        buyer_location=buyer.buyer_profile.location if (buyer and buyer.buyer_profile) else None,
        crop_name=product.crop_name if product else None,
        product_unit=product.unit if product else None,
        product_quantity=product.quantity if product else None,
        product_status=product.status if product else None,
        current_highest_bid=product.current_highest_bid if product else None,
        amount=b.amount,
        status=b.status,
        message=b.message or "",
        created_at=b.created_at,
        updated_at=b.updated_at,
    )


@router.post("", response_model=BidOut, status_code=status.HTTP_201_CREATED)
async def submit_bid(
    payload: BidCreateRequest,
    current_user: User = Depends(require_role("buyer")),
    db: Session = Depends(get_db),
):
    bid = place_or_increase_bid(
        db=db,
        buyer=current_user,
        product_id=payload.product_id,
        amount=payload.amount,
        message=payload.message or "",
    )
    out = serialize_bid(bid)
    await ws_manager.broadcast_to_product(
        payload.product_id,
        {
            "event": "new_bid",
            "product_id": payload.product_id,
            "current_highest_bid": bid.amount,
            "bid": out.model_dump(mode="json"),
        },
    )
    return out


@router.get("/my-bids", response_model=List[BidOut])
def get_buyer_bids(
    current_user: User = Depends(require_role("buyer")),
    db: Session = Depends(get_db),
):
    bids = (
        db.query(Bid)
        .filter(Bid.buyer_id == current_user.id)
        .order_by(Bid.created_at.desc())
        .all()
    )
    return [serialize_bid(b) for b in bids]


@router.get("/received", response_model=List[BidOut])
def get_farmer_received_bids(
    current_user: User = Depends(require_role("farmer")),
    db: Session = Depends(get_db),
):
    bids = (
        db.query(Bid)
        .join(AgriculturalProduct, Bid.product_id == AgriculturalProduct.id)
        .filter(AgriculturalProduct.farmer_id == current_user.id)
        .order_by(Bid.created_at.desc())
        .all()
    )
    return [serialize_bid(b) for b in bids]


@router.get("/product/{product_id}", response_model=List[BidOut])
def get_product_bids(product_id: int, db: Session = Depends(get_db)):
    bids = (
        db.query(Bid)
        .filter(Bid.product_id == product_id)
        .order_by(Bid.amount.desc(), Bid.created_at.desc())
        .all()
    )
    return [serialize_bid(b) for b in bids]


@router.post("/{bid_id}/accept", response_model=TransactionOut)
async def accept_bid(
    bid_id: int,
    current_user: User = Depends(require_role("farmer", "admin")),
    db: Session = Depends(get_db),
):
    tx = accept_bid_for_product(db=db, farmer=current_user, bid_id=bid_id)
    tx_out = TransactionOut(
        id=tx.id,
        product_id=tx.product_id,
        bid_id=tx.bid_id,
        farmer_id=tx.farmer_id,
        buyer_id=tx.buyer_id,
        farmer_name=tx.farmer.full_name if tx.farmer else "Farmer",
        buyer_name=tx.buyer.full_name if tx.buyer else "Buyer",
        buyer_business=tx.buyer.buyer_profile.business_name if (tx.buyer and tx.buyer.buyer_profile) else None,
        crop_name=tx.crop_name,
        quantity=tx.quantity,
        unit=tx.unit,
        price_per_unit=tx.price_per_unit,
        total_amount=tx.total_amount,
        status=tx.status,
        payment_method=tx.payment_method,
        receipt_number=tx.receipt_number,
        created_at=tx.created_at,
    )
    await ws_manager.broadcast_to_product(
        tx.product_id,
        {
            "event": "bid_accepted",
            "product_id": tx.product_id,
            "winning_bid_id": tx.bid_id,
            "transaction": tx_out.model_dump(mode="json"),
        },
    )
    return tx_out


@router.post("/{bid_id}/reject", response_model=BidOut)
async def reject_bid(
    bid_id: int,
    current_user: User = Depends(require_role("farmer", "admin")),
    db: Session = Depends(get_db),
):
    bid = reject_bid_for_product(db=db, farmer=current_user, bid_id=bid_id)
    out = serialize_bid(bid)
    await ws_manager.broadcast_to_product(
        bid.product_id,
        {
            "event": "bid_rejected",
            "product_id": bid.product_id,
            "bid_id": bid.id,
            "current_highest_bid": out.current_highest_bid,
        },
    )
    return out

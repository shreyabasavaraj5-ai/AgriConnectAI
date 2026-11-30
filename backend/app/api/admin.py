from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.auth.dependencies import require_role
from app.database.session import get_db
from app.models.bidding import Bid, Transaction
from app.models.equipment import EquipmentOrder, EquipmentProduct
from app.models.product import AgriculturalProduct
from app.models.rewards import RewardPoints
from app.models.user import User
from app.services.reward_service import award_points

router = APIRouter(prefix="/api/admin", tags=["Administrator"])


class AdminRewardAdjustRequest(BaseModel):
    farmer_id: int
    points: int = Field(..., gt=0, le=5000)
    description: str = Field(..., min_length=3, max_length=200)


@router.get("/stats")
def get_platform_stats(
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    total_farmers = db.query(User).filter(User.role == "farmer").count()
    total_buyers = db.query(User).filter(User.role == "buyer").count()
    total_products = db.query(AgriculturalProduct).count()
    open_listings = db.query(AgriculturalProduct).filter(AgriculturalProduct.status == "open").count()
    total_bids = db.query(Bid).count()
    total_transactions = db.query(Transaction).count()
    total_trade_volume = db.query(func.coalesce(func.sum(Transaction.total_amount), 0.0)).scalar() or 0.0
    total_equipment = db.query(EquipmentProduct).count()
    total_equipment_orders = db.query(EquipmentOrder).count()

    # Category breakdown for admin chart
    category_rows = (
        db.query(AgriculturalProduct.category, func.count(AgriculturalProduct.id))
        .group_by(AgriculturalProduct.category)
        .all()
    )
    categories = [{"category": row[0], "count": row[1]} for row in category_rows]

    return {
        "total_farmers": total_farmers,
        "total_buyers": total_buyers,
        "total_products": total_products,
        "open_listings": open_listings,
        "total_bids": total_bids,
        "total_transactions": total_transactions,
        "total_trade_volume": round(float(total_trade_volume), 2),
        "total_equipment": total_equipment,
        "total_equipment_orders": total_equipment_orders,
        "category_breakdown": categories,
    }


@router.get("/users")
def list_all_users(
    role: str | None = None,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if role and role != "all":
        query = query.filter(User.role == role)
    users = query.order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        rp = db.query(RewardPoints).filter(RewardPoints.farmer_id == u.id).first() if u.role == "farmer" else None
        result.append({
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "mobile_number": u.mobile_number,
            "role": u.role,
            "preferred_language": u.preferred_language,
            "is_active": u.is_active,
            "created_at": u.created_at,
            "location": (
                f"{u.farmer_profile.district}, {u.farmer_profile.state}"
                if u.farmer_profile
                else (u.buyer_profile.location if u.buyer_profile else "Platform HQ")
            ),
            "business_name": u.buyer_profile.business_name if u.buyer_profile else None,
            "crops_cultivated": u.farmer_profile.crops_cultivated if u.farmer_profile else None,
            "reward_points": rp.total_points if rp else 0,
        })
    return result


@router.patch("/users/{user_id}/toggle-active")
def toggle_user_active(
    user_id: int,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if user.id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot deactivate your own admin account.")
    user.is_active = not user.is_active
    db.commit()
    return {"id": user.id, "is_active": user.is_active}


@router.get("/bids")
def list_all_bids(
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    bids = db.query(Bid).order_by(Bid.created_at.desc()).all()
    return [
        {
            "id": b.id,
            "product_id": b.product_id,
            "crop_name": b.product.crop_name if b.product else "",
            "buyer_name": b.buyer.full_name if b.buyer else "",
            "business_name": b.buyer.buyer_profile.business_name if (b.buyer and b.buyer.buyer_profile) else "",
            "amount": b.amount,
            "status": b.status,
            "created_at": b.created_at,
        }
        for b in bids
    ]


@router.post("/rewards/award")
def admin_award_bonus_points(
    payload: AdminRewardAdjustRequest,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    farmer = db.query(User).filter(User.id == payload.farmer_id, User.role == "farmer").first()
    if not farmer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farmer not found.")

    import uuid
    ok, pts = award_points(
        db,
        farmer_id=farmer.id,
        action_type="admin_bonus",
        activity_key=f"admin_bonus_{uuid.uuid4().hex[:8]}",
        description=f"Admin Bonus: {payload.description}",
        points_override=payload.points,
    )
    db.commit()
    return {"awarded": ok, "points_added": pts}

import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user, require_role
from app.database.session import get_db
from app.models.equipment import EquipmentOrder, EquipmentProduct
from app.models.misc import Notification
from app.models.user import User
from app.schemas.equipment import EquipmentCreate, EquipmentOrderOut, EquipmentOrderRequest, EquipmentOut
from app.services.reward_service import redeem_points

router = APIRouter(prefix="/api/equipment", tags=["Equipment Marketplace"])


def serialize_equipment(e: EquipmentProduct) -> EquipmentOut:
    discounted = round(e.price * (1 - (e.discount_percent / 100.0)), 2)
    return EquipmentOut(
        id=e.id,
        name=e.name,
        category=e.category,
        description=e.description,
        price=e.price,
        discount_percent=e.discount_percent,
        discounted_price=discounted,
        company_sponsor=e.company_sponsor,
        sponsor_offer=e.sponsor_offer or "",
        image_url=e.image_url,
        stock=e.stock,
        rating=e.rating,
        max_reward_points_redeemable=e.max_reward_points_redeemable,
        specs_json=e.specs_json or "{}",
    )


@router.get("", response_model=List[EquipmentOut])
def list_equipment(
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(EquipmentProduct)
    if category and category != "All":
        query = query.filter(EquipmentProduct.category == category)
    if search:
        query = query.filter(EquipmentProduct.name.ilike(f"%{search.strip()}%"))
    items = query.order_by(EquipmentProduct.id.asc()).all()
    return [serialize_equipment(e) for e in items]


@router.post("", response_model=EquipmentOut, status_code=status.HTTP_201_CREATED)
def create_equipment_item(
    payload: EquipmentCreate,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    item = EquipmentProduct(
        name=payload.name,
        category=payload.category,
        description=payload.description,
        price=payload.price,
        discount_percent=payload.discount_percent,
        company_sponsor=payload.company_sponsor,
        sponsor_offer=payload.sponsor_offer,
        image_url=payload.image_url,
        stock=payload.stock,
        max_reward_points_redeemable=payload.max_reward_points_redeemable,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize_equipment(item)


@router.post("/orders", response_model=EquipmentOrderOut, status_code=status.HTTP_201_CREATED)
def order_equipment(
    payload: EquipmentOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(EquipmentProduct).filter(EquipmentProduct.id == payload.equipment_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment item not found.")
    if item.stock < payload.quantity:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Requested quantity exceeds available stock.")

    base_discounted = round(item.price * (1 - item.discount_percent / 100.0), 2)
    subtotal = round(base_discounted * payload.quantity, 2)
    sponsor_discount = round((item.price - base_discounted) * payload.quantity, 2)

    points_to_redeem = payload.points_to_redeem
    points_discount = 0.0
    if points_to_redeem > 0:
        if current_user.role != "farmer":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only farmers can redeem loyalty reward points.")
        max_allowed = item.max_reward_points_redeemable * payload.quantity
        if points_to_redeem > max_allowed:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Maximum {max_allowed} reward points can be redeemed for this order.",
            )
        # 1 reward point = Rs. 1 discount
        points_discount = min(float(points_to_redeem), subtotal * 0.5)
        actual_points = int(points_discount)
        order_key = f"equip_redeem_{uuid.uuid4().hex[:10]}"
        ok = redeem_points(
            db,
            farmer_id=current_user.id,
            points=actual_points,
            activity_key=order_key,
            description=f"Redeemed {actual_points} pts for discount on {item.name}.",
        )
        if not ok:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Insufficient reward points balance.")
        points_to_redeem = actual_points

    final_amount = round(max(0.0, subtotal - points_discount), 2)
    order_number = f"ORD-{uuid.uuid4().hex[:8].upper()}"

    order = EquipmentOrder(
        user_id=current_user.id,
        equipment_id=item.id,
        quantity=payload.quantity,
        unit_price=base_discounted,
        points_redeemed=points_to_redeem,
        discount_amount=round(sponsor_discount + points_discount, 2),
        final_amount=final_amount,
        status="confirmed",
        shipping_address=payload.shipping_address.strip(),
        order_number=order_number,
    )
    item.stock -= payload.quantity
    db.add(order)
    db.add(
        Notification(
            user_id=current_user.id,
            title="Equipment Order Confirmed",
            message=f"Order {order_number} for {item.name} (x{payload.quantity}) confirmed. Final payable: Rs. {final_amount:,.2f}.",
            notif_type="system",
            link="/equipment",
        )
    )
    db.commit()
    db.refresh(order)

    return EquipmentOrderOut(
        id=order.id,
        equipment_id=order.equipment_id,
        equipment_name=item.name,
        equipment_image=item.image_url,
        quantity=order.quantity,
        unit_price=order.unit_price,
        points_redeemed=order.points_redeemed,
        discount_amount=order.discount_amount,
        final_amount=order.final_amount,
        status=order.status,
        shipping_address=order.shipping_address,
        order_number=order.order_number,
        created_at=order.created_at,
    )


@router.get("/orders/my", response_model=List[EquipmentOrderOut])
def my_equipment_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    orders = (
        db.query(EquipmentOrder)
        .filter(EquipmentOrder.user_id == current_user.id)
        .order_by(EquipmentOrder.created_at.desc())
        .all()
    )
    return [
        EquipmentOrderOut(
            id=o.id,
            equipment_id=o.equipment_id,
            equipment_name=o.equipment.name if o.equipment else "Equipment",
            equipment_image=o.equipment.image_url if o.equipment else "/static/images/equip-tools.svg",
            quantity=o.quantity,
            unit_price=o.unit_price,
            points_redeemed=o.points_redeemed,
            discount_amount=o.discount_amount,
            final_amount=o.final_amount,
            status=o.status,
            shipping_address=o.shipping_address,
            order_number=o.order_number,
            created_at=o.created_at,
        )
        for o in orders
    ]

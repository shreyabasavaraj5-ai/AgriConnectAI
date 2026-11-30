from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user, require_role
from app.database.session import get_db
from app.models.bidding import Transaction
from app.models.user import User
from app.schemas.bidding import TransactionOut
from app.services.wallet_service import debit_wallet

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


def serialize_transaction(tx: Transaction) -> TransactionOut:
    return TransactionOut(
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


@router.get("", response_model=List[TransactionOut])
def list_my_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "admin":
        txs = db.query(Transaction).order_by(Transaction.created_at.desc()).all()
    else:
        txs = (
            db.query(Transaction)
            .filter(or_(Transaction.farmer_id == current_user.id, Transaction.buyer_id == current_user.id))
            .order_by(Transaction.created_at.desc())
            .all()
        )
    return [serialize_transaction(t) for t in txs]


@router.post("/{transaction_id}/pay-wallet", response_model=TransactionOut)
def pay_pending_transaction_with_wallet(
    transaction_id: int,
    current_user: User = Depends(require_role("buyer")),
    db: Session = Depends(get_db),
):
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")
    if tx.buyer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your transaction.")
    if tx.status == "completed":
        return serialize_transaction(tx)

    paid, _ = debit_wallet(
        db,
        user_id=current_user.id,
        amount=tx.total_amount,
        description=f"Settled crop purchase: {tx.crop_name} ({tx.quantity} {tx.unit})",
        reference_id=tx.receipt_number,
    )
    if not paid:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Insufficient wallet balance. Please add funds to your wallet first.",
        )

    tx.status = "completed"
    tx.payment_method = "wallet"
    db.commit()
    db.refresh(tx)
    return serialize_transaction(tx)

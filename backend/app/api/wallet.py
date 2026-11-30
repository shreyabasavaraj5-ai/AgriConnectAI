from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.auth.dependencies import require_role
from app.database.session import get_db
from app.models.bidding import Transaction
from app.models.user import User
from app.models.wallet import WalletTransaction
from app.schemas.wallet import WalletAddFundsRequest, WalletOut, WalletRefundRequest, WalletTransactionOut
from app.services.wallet_service import (
    LOW_BALANCE_THRESHOLD,
    add_funds,
    get_or_create_wallet,
    refund_to_wallet,
)

router = APIRouter(prefix="/api/wallet", tags=["Prepaid Wallet"])


def serialize_wallet(db: Session, user_id: int) -> WalletOut:
    wallet = get_or_create_wallet(db, user_id)
    db.commit()
    db.refresh(wallet)
    txs = (
        db.query(WalletTransaction)
        .filter(WalletTransaction.wallet_id == wallet.id)
        .order_by(WalletTransaction.created_at.desc())
        .all()
    )
    return WalletOut(
        id=wallet.id,
        user_id=wallet.user_id,
        balance=round(wallet.balance, 2),
        low_balance_alert=wallet.balance < LOW_BALANCE_THRESHOLD,
        updated_at=wallet.updated_at,
        transactions=[WalletTransactionOut.model_validate(t) for t in txs],
    )


@router.get("", response_model=WalletOut)
def get_wallet(
    current_user: User = Depends(require_role("buyer", "admin")),
    db: Session = Depends(get_db),
):
    return serialize_wallet(db, current_user.id)


@router.post("/add-funds", response_model=WalletOut)
def wallet_add_funds(
    payload: WalletAddFundsRequest,
    current_user: User = Depends(require_role("buyer")),
    db: Session = Depends(get_db),
):
    add_funds(db, current_user.id, payload.amount, payload.payment_method)
    db.commit()
    return serialize_wallet(db, current_user.id)


@router.post("/simulate-refund", response_model=WalletOut)
def wallet_simulate_refund(
    payload: WalletRefundRequest,
    current_user: User = Depends(require_role("buyer")),
    db: Session = Depends(get_db),
):
    refund_amount = payload.amount or 0.0
    ref_id = None
    if payload.transaction_id:
        tx = db.query(Transaction).filter(Transaction.id == payload.transaction_id, Transaction.buyer_id == current_user.id).first()
        if not tx:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found for refund.")
        if tx.status == "refunded":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Transaction already refunded.")
        refund_amount = tx.total_amount
        ref_id = tx.receipt_number
        tx.status = "refunded"

    if refund_amount <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Specify a positive refund amount or valid transaction.")

    refund_to_wallet(db, current_user.id, refund_amount, payload.reason, ref_id)
    db.commit()
    return serialize_wallet(db, current_user.id)

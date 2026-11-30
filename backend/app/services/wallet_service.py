import uuid
from sqlalchemy.orm import Session
from app.models.wallet import Wallet, WalletTransaction
from app.models.misc import Notification

LOW_BALANCE_THRESHOLD = 10000.0


def generate_receipt_code(prefix: str = "WAL") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10].upper()}"


def get_or_create_wallet(db: Session, user_id: int) -> Wallet:
    wallet = db.query(Wallet).filter(Wallet.user_id == user_id).first()
    if not wallet:
        wallet = Wallet(user_id=user_id, balance=0.0)
        db.add(wallet)
        db.flush()
    return wallet


def add_funds(db: Session, user_id: int, amount: float, payment_method: str = "Simulated UPI") -> WalletTransaction:
    wallet = get_or_create_wallet(db, user_id)
    wallet.balance = round(wallet.balance + amount, 2)
    tx = WalletTransaction(
        wallet_id=wallet.id,
        user_id=user_id,
        amount=round(amount, 2),
        tx_type="deposit",
        status="completed",
        description=f"Wallet top-up via {payment_method}",
        reference_id=f"TOPUP-{uuid.uuid4().hex[:8].upper()}",
        receipt_code=generate_receipt_code("DEP"),
    )
    db.add(tx)
    db.add(
        Notification(
            user_id=user_id,
            title="Wallet Top-up Successful",
            message=f"Rs. {amount:,.2f} added to your prepaid wallet via {payment_method}.",
            notif_type="wallet",
            link="/buyer/wallet",
        )
    )
    db.flush()
    return tx


def debit_wallet(
    db: Session,
    user_id: int,
    amount: float,
    description: str,
    reference_id: str | None = None,
) -> tuple[bool, WalletTransaction | None]:
    wallet = get_or_create_wallet(db, user_id)
    if wallet.balance < amount:
        db.add(
            Notification(
                user_id=user_id,
                title="Low Wallet Balance",
                message=f"Insufficient wallet balance (Rs. {wallet.balance:,.2f}) for payment of Rs. {amount:,.2f}. Please add funds.",
                notif_type="wallet",
                link="/buyer/wallet",
            )
        )
        db.flush()
        return False, None

    wallet.balance = round(wallet.balance - amount, 2)
    tx = WalletTransaction(
        wallet_id=wallet.id,
        user_id=user_id,
        amount=round(-amount, 2),
        tx_type="payment",
        status="completed",
        description=description,
        reference_id=reference_id,
        receipt_code=generate_receipt_code("PAY"),
    )
    db.add(tx)

    if wallet.balance < LOW_BALANCE_THRESHOLD:
        db.add(
            Notification(
                user_id=user_id,
                title="Low Wallet Balance Alert",
                message=f"Your wallet balance is Rs. {wallet.balance:,.2f}. Consider adding funds before placing high-value bids.",
                notif_type="wallet",
                link="/buyer/wallet",
            )
        )
    db.flush()
    return True, tx


def refund_to_wallet(
    db: Session,
    user_id: int,
    amount: float,
    reason: str,
    reference_id: str | None = None,
) -> WalletTransaction:
    wallet = get_or_create_wallet(db, user_id)
    wallet.balance = round(wallet.balance + amount, 2)
    tx = WalletTransaction(
        wallet_id=wallet.id,
        user_id=user_id,
        amount=round(amount, 2),
        tx_type="refund",
        status="completed",
        description=f"Refund: {reason}",
        reference_id=reference_id,
        receipt_code=generate_receipt_code("REF"),
    )
    db.add(tx)
    db.add(
        Notification(
            user_id=user_id,
            title="Wallet Refund Credited",
            message=f"Rs. {amount:,.2f} has been refunded to your wallet ({reason}).",
            notif_type="wallet",
            link="/buyer/wallet",
        )
    )
    db.flush()
    return tx

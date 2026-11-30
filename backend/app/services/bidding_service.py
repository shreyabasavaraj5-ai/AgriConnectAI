import uuid
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.bidding import Bid, Transaction
from app.models.misc import Notification
from app.models.product import AgriculturalProduct
from app.models.user import User
from app.services.reward_service import award_points
from app.services.wallet_service import debit_wallet


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def place_or_increase_bid(
    db: Session,
    buyer: User,
    product_id: int,
    amount: float,
    message: str = "",
) -> Bid:
    if buyer.role != "buyer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authenticated buyers can place bids.",
        )

    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product listing not found.")

    if product.status != "open":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bidding is closed for this listing.",
        )

    if _ensure_aware(product.bidding_ends_at) <= datetime.now(timezone.utc):
        product.status = "closed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bidding time for this listing has expired.",
        )

    if amount < product.min_acceptable_price:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bid amount (Rs. {amount:,.2f}) cannot be below minimum acceptable price (Rs. {product.min_acceptable_price:,.2f}).",
        )

    if product.current_highest_bid > 0 and amount <= product.current_highest_bid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Your bid must be higher than the current highest bid of Rs. {product.current_highest_bid:,.2f}.",
        )

    # Mark previous active bids as outbid and notify previous highest bidder
    previous_active_bids = (
        db.query(Bid)
        .filter(Bid.product_id == product.id, Bid.status == "active")
        .all()
    )
    notified_buyers = set()
    for prev_bid in previous_active_bids:
        prev_bid.status = "outbid"
        if prev_bid.buyer_id != buyer.id and prev_bid.buyer_id not in notified_buyers:
            notified_buyers.add(prev_bid.buyer_id)
            db.add(
                Notification(
                    user_id=prev_bid.buyer_id,
                    title=f"Outbid on {product.crop_name}",
                    message=f"A buyer placed a higher bid of Rs. {amount:,.2f}/{product.unit} on {product.crop_name}.",
                    notif_type="bid",
                    link=f"/marketplace/{product.id}",
                )
            )

    # Check if this buyer already has a bid on this product; update or create new history entry?
    # Keeping each bid as a record or updating existing? Creating a fresh Bid record preserves full bid history timeline!
    new_bid = Bid(
        product_id=product.id,
        buyer_id=buyer.id,
        amount=round(amount, 2),
        status="active",
        message=message or "",
    )
    db.add(new_bid)
    product.current_highest_bid = round(amount, 2)

    # Notify farmer
    db.add(
        Notification(
            user_id=product.farmer_id,
            title=f"New Highest Bid on {product.crop_name}",
            message=f"{buyer.full_name} bid Rs. {amount:,.2f}/{product.unit} for your {product.crop_name} ({product.quantity} {product.unit}).",
            notif_type="bid",
            link="/farmer/bidding",
        )
    )

    db.commit()
    db.refresh(new_bid)
    return new_bid


def accept_bid_for_product(db: Session, farmer: User, bid_id: int) -> Transaction:
    bid = db.query(Bid).filter(Bid.id == bid_id).first()
    if not bid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bid not found.")

    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == bid.product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    if product.farmer_id != farmer.id and farmer.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the listing farmer can accept a bid.",
        )

    if product.status != "open" or product.winning_bid_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This listing is already closed and cannot accept another winning bid.",
        )

    existing_tx = db.query(Transaction).filter(Transaction.product_id == product.id).first()
    if existing_tx:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A winning transaction already exists for this listing.",
        )

    if bid.status == "rejected":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot accept an already rejected bid.",
        )

    # Update bids and close product
    all_bids = db.query(Bid).filter(Bid.product_id == product.id).all()
    for b in all_bids:
        if b.id == bid.id:
            b.status = "accepted"
        elif b.status != "rejected":
            b.status = "rejected"

    product.status = "closed"
    product.winning_bid_id = bid.id
    product.current_highest_bid = bid.amount

    total_amount = round(bid.amount * product.quantity, 2)
    receipt_number = f"TXN-{uuid.uuid4().hex[:10].upper()}"

    # Attempt automatic settlement via buyer prepaid wallet
    paid, _ = debit_wallet(
        db,
        user_id=bid.buyer_id,
        amount=total_amount,
        description=f"Crop purchase: {product.crop_name} ({product.quantity} {product.unit} @ Rs. {bid.amount:,.2f})",
        reference_id=receipt_number,
    )
    tx_status = "completed" if paid else "pending_payment"

    transaction = Transaction(
        product_id=product.id,
        bid_id=bid.id,
        farmer_id=product.farmer_id,
        buyer_id=bid.buyer_id,
        crop_name=product.crop_name,
        quantity=product.quantity,
        unit=product.unit,
        price_per_unit=bid.amount,
        total_amount=total_amount,
        status=tx_status,
        payment_method="wallet" if paid else "wallet_pending",
        receipt_number=receipt_number,
    )
    db.add(transaction)
    db.flush()

    # Award farmer reward points for completing a transaction (prevents duplicates via unique activity_key)
    award_points(
        db,
        farmer_id=product.farmer_id,
        action_type="transaction_completed",
        activity_key=f"transaction_completed_{transaction.id}",
        description=f"Completed sale of {product.crop_name} ({product.quantity} {product.unit}) to buyer.",
    )

    # Notify buyer & farmer
    db.add(
        Notification(
            user_id=bid.buyer_id,
            title=f"Bid Accepted for {product.crop_name}!",
            message=(
                f"Congratulations! Your bid of Rs. {bid.amount:,.2f}/{product.unit} won. Total: Rs. {total_amount:,.2f}. "
                + ("Paid from wallet." if paid else "Please complete wallet payment in your dashboard.")
            ),
            notif_type="deal",
            link="/buyer/transactions",
        )
    )
    db.add(
        Notification(
            user_id=product.farmer_id,
            title=f"Sale Confirmed: {product.crop_name}",
            message=f"You accepted Rs. {bid.amount:,.2f}/{product.unit}. Receipt {receipt_number} generated and +200 reward points awarded!",
            notif_type="deal",
            link="/farmer/transactions",
        )
    )

    db.commit()
    db.refresh(transaction)
    return transaction


def reject_bid_for_product(db: Session, farmer: User, bid_id: int) -> Bid:
    bid = db.query(Bid).filter(Bid.id == bid_id).first()
    if not bid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bid not found.")

    product = db.query(AgriculturalProduct).filter(AgriculturalProduct.id == bid.product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    if product.farmer_id != farmer.id and farmer.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to reject this bid.")

    if product.status != "open":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot reject bids on a closed listing.")

    bid.status = "rejected"

    # Recompute current highest active bid
    highest_active = (
        db.query(Bid)
        .filter(Bid.product_id == product.id, Bid.status != "rejected")
        .order_by(Bid.amount.desc())
        .first()
    )
    if highest_active:
        highest_active.status = "active"
        product.current_highest_bid = highest_active.amount
    else:
        product.current_highest_bid = 0.0

    db.add(
        Notification(
            user_id=bid.buyer_id,
            title=f"Bid Declined on {product.crop_name}",
            message=f"The farmer declined your bid of Rs. {bid.amount:,.2f}/{product.unit}. You can place an improved offer while bidding is open.",
            notif_type="bid",
            link=f"/marketplace/{product.id}",
        )
    )
    db.commit()
    db.refresh(bid)
    return bid

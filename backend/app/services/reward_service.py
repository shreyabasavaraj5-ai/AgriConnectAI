from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models.rewards import RewardHistory, RewardPoints
from app.models.misc import Notification

REWARD_RULES = {
    "registration": 100,
    "profile_completed": 150,
    "product_listed": 50,
    "accurate_listing": 25,
    "transaction_completed": 200,
}


def get_or_create_reward_account(db: Session, farmer_id: int) -> RewardPoints:
    account = db.query(RewardPoints).filter(RewardPoints.farmer_id == farmer_id).first()
    if not account:
        account = RewardPoints(farmer_id=farmer_id, total_points=0, earned_points=0, redeemed_points=0)
        db.add(account)
        db.flush()
    return account


def award_points(
    db: Session,
    farmer_id: int,
    action_type: str,
    activity_key: str,
    description: str,
    points_override: int | None = None,
) -> tuple[bool, int]:
    """
    Award loyalty points to a farmer, preventing duplicate awards for the same activity_key.
    Returns (awarded: bool, points_added: int).
    """
    existing = (
        db.query(RewardHistory)
        .filter(RewardHistory.farmer_id == farmer_id, RewardHistory.activity_key == activity_key)
        .first()
    )
    if existing:
        return False, 0

    points = points_override if points_override is not None else REWARD_RULES.get(action_type, 0)
    if points <= 0:
        return False, 0

    account = get_or_create_reward_account(db, farmer_id)
    try:
        with db.begin_nested():
            history = RewardHistory(
                farmer_id=farmer_id,
                points=points,
                action_type=action_type,
                activity_key=activity_key,
                description=description,
            )
            db.add(history)
            account.earned_points += points
            account.total_points += points
            db.flush()
    except IntegrityError:
        return False, 0

    db.add(
        Notification(
            user_id=farmer_id,
            title=f"+{points} Reward Points Earned!",
            message=description,
            notif_type="reward",
            link="/farmer/rewards",
        )
    )
    return True, points


def redeem_points(
    db: Session,
    farmer_id: int,
    points: int,
    activity_key: str,
    description: str,
) -> bool:
    if points <= 0:
        return True
    account = get_or_create_reward_account(db, farmer_id)
    if account.total_points < points:
        return False

    history = RewardHistory(
        farmer_id=farmer_id,
        points=-points,
        action_type="redeemed",
        activity_key=activity_key,
        description=description,
    )
    db.add(history)
    account.redeemed_points += points
    account.total_points -= points
    db.flush()
    return True

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.auth.dependencies import require_role
from app.database.session import get_db
from app.models.rewards import RewardHistory
from app.models.user import User
from app.schemas.wallet import RewardHistoryOut, RewardsDashboardOut
from app.services.reward_service import get_or_create_reward_account

router = APIRouter(prefix="/api/rewards", tags=["Farmer Rewards"])


@router.get("", response_model=RewardsDashboardOut)
def get_my_rewards(
    current_user: User = Depends(require_role("farmer")),
    db: Session = Depends(get_db),
):
    account = get_or_create_reward_account(db, current_user.id)
    db.commit()
    db.refresh(account)

    history = (
        db.query(RewardHistory)
        .filter(RewardHistory.farmer_id == current_user.id)
        .order_by(RewardHistory.created_at.desc())
        .all()
    )
    return RewardsDashboardOut(
        total_points=account.total_points,
        earned_points=account.earned_points,
        redeemed_points=account.redeemed_points,
        history=[RewardHistoryOut.model_validate(h) for h in history],
    )

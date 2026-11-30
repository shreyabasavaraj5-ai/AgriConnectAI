from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user
from app.auth.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.user import BuyerProfile, FarmerProfile, User
from app.schemas.auth import (
    AuthResponse,
    BuyerProfileUpdate,
    BuyerRegisterRequest,
    FarmerProfileUpdate,
    FarmerRegisterRequest,
    LoginRequest,
    UserOut,
)
from app.services.reward_service import award_points
from app.services.wallet_service import add_funds, get_or_create_wallet

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register/farmer", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_farmer(payload: FarmerRegisterRequest, db: Session = Depends(get_db)):
    existing = (
        db.query(User)
        .filter(or_(User.email == payload.email, User.mobile_number == payload.mobile_number.strip()))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email or mobile number already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email,
        mobile_number=payload.mobile_number.strip(),
        password_hash=hash_password(payload.password),
        role="farmer",
        preferred_language=payload.preferred_language or "en",
        is_active=True,
    )
    db.add(user)
    db.flush()

    profile_completed = bool(
        payload.state.strip()
        and payload.district.strip()
        and payload.village.strip()
        and payload.crops_cultivated.strip()
    )
    profile = FarmerProfile(
        user_id=user.id,
        state=payload.state.strip(),
        district=payload.district.strip(),
        village=payload.village.strip(),
        crops_cultivated=payload.crops_cultivated.strip(),
        farm_size_acres=payload.farm_size_acres or "",
        profile_completed=profile_completed,
    )
    db.add(profile)
    db.flush()

    # Award registration reward points
    award_points(
        db,
        farmer_id=user.id,
        action_type="registration",
        activity_key="registration",
        description="Welcome bonus for registering as a farmer on AgriConnect AI.",
    )
    if profile_completed:
        award_points(
            db,
            farmer_id=user.id,
            action_type="profile_completed",
            activity_key="profile_completed",
            description="Completed full farmer profile during registration.",
        )

    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/register/buyer", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_buyer(payload: BuyerRegisterRequest, db: Session = Depends(get_db)):
    existing = (
        db.query(User)
        .filter(or_(User.email == payload.email, User.mobile_number == payload.mobile_number.strip()))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email or mobile number already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email,
        mobile_number=payload.mobile_number.strip(),
        password_hash=hash_password(payload.password),
        role="buyer",
        preferred_language=payload.preferred_language or "en",
        is_active=True,
    )
    db.add(user)
    db.flush()

    profile = BuyerProfile(
        user_id=user.id,
        business_name=payload.business_name.strip(),
        business_type=payload.business_type.strip(),
        location=payload.location.strip(),
    )
    db.add(profile)
    get_or_create_wallet(db, user.id)
    # Credit simulated welcome demo balance so buyer can test wallet & bidding smoothly
    add_funds(db, user.id, 100000.0, "Welcome Demo Prepaid Credit")

    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip().lower()
    user = (
        db.query(User)
        .filter(or_(User.email == ident, User.mobile_number == payload.identifier.strip()))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/mobile number or password.",
        )
    if payload.role and user.role != payload.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This account is registered as '{user.role}', not '{payload.role}'.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is currently disabled. Contact administrator.",
        )

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.put("/profile/farmer", response_model=UserOut)
def update_farmer_profile(
    payload: FarmerProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "farmer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Farmer role required.")

    if payload.full_name:
        current_user.full_name = payload.full_name.strip()
    if payload.preferred_language:
        current_user.preferred_language = payload.preferred_language

    profile = current_user.farmer_profile
    if not profile:
        profile = FarmerProfile(user_id=current_user.id, state="", district="", village="", crops_cultivated="")
        db.add(profile)
        db.flush()

    for field in ("state", "district", "village", "crops_cultivated", "farm_size_acres", "bio"):
        val = getattr(payload, field)
        if val is not None:
            setattr(profile, field, val.strip())

    is_complete = bool(
        profile.state
        and profile.district
        and profile.village
        and profile.crops_cultivated
    )
    profile.profile_completed = is_complete
    if is_complete:
        award_points(
            db,
            farmer_id=current_user.id,
            action_type="profile_completed",
            activity_key="profile_completed",
            description="Completed full farmer profile details.",
        )

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.put("/profile/buyer", response_model=UserOut)
def update_buyer_profile(
    payload: BuyerProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "buyer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Buyer role required.")

    if payload.full_name:
        current_user.full_name = payload.full_name.strip()
    if payload.preferred_language:
        current_user.preferred_language = payload.preferred_language

    profile = current_user.buyer_profile
    if profile:
        for field in ("business_name", "business_type", "location"):
            val = getattr(payload, field)
            if val is not None:
                setattr(profile, field, val.strip())

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)

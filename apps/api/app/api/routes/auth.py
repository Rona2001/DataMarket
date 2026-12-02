from fastapi import APIRouter, BackgroundTasks, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core import brevo, notifications
from app.core.config import settings
from app.core.security import get_current_user
from app.db.session import get_db
from app.schemas.user import (
    ForgotPasswordRequest,
    RefreshTokenRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserMe,
    UserRegister,
)
from app.services.auth_service import (
    login_user,
    refresh_access_token,
    register_user,
    request_password_reset,
    reset_password,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserMe, status_code=201)
def register(data: UserRegister, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """
    Register a new account (buyer, seller, or both).
    Sends a welcome email and adds the user to Brevo — both best-effort and
    non-blocking, so email/Brevo issues never delay or fail signup.
    """
    user = register_user(db, data)
    role = user.role.value if hasattr(user.role, "value") else str(user.role)

    background_tasks.add_task(notifications.welcome, user.email, user.full_name, role)
    # Pass the users-list id explicitly (0 = add contact but no list). Passing
    # None here would make add_contact fall back to the quality-report list.
    background_tasks.add_task(
        brevo.add_contact,
        user.email,
        {"FULLNAME": user.full_name or "", "ROLE": role},
        settings.BREVO_USERS_LIST_ID,
    )
    return user


@router.post("/login", response_model=TokenResponse)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """
    Login with email + password. Returns JWT access & refresh tokens.
    Use the access_token as: Authorization: Bearer <token>
    """
    return login_user(db, email=form.username, password=form.password)


@router.post("/refresh", response_model=TokenResponse)
def refresh(body: RefreshTokenRequest, db: Session = Depends(get_db)):
    """
    Get a new access token using a refresh token (no re-login needed).
    """
    return refresh_access_token(db, body.refresh_token)


@router.post("/forgot-password", status_code=202)
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Email a password-reset link. Responds 202 whether or not the email
    exists, to avoid account enumeration.
    """
    request_password_reset(db, body.email)
    return {"message": "If an account exists for this email, a reset link has been sent."}


@router.post("/reset-password")
def do_reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Set a new password using a token from the reset email."""
    reset_password(db, body.token, body.new_password)
    return {"message": "Password updated — you can now sign in."}


@router.get("/me", response_model=UserMe)
def get_me(current_user=Depends(get_current_user)):
    """
    Return the profile of the currently authenticated user.
    """
    return current_user

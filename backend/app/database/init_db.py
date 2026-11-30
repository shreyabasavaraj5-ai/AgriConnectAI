import os
from app.config.settings import get_settings
from app.database.session import Base, engine
import app.models  # noqa: F401 - register all SQLAlchemy models

settings = get_settings()


def init_database():
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(os.path.join("static", "images"), exist_ok=True)
    Base.metadata.create_all(bind=engine)

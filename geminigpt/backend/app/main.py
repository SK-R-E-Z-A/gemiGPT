"""Main FastAPI application factory."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db.session import engine
from app.db.models import Base
from app.routers.auth import router as auth_router
from app.routers.chat import router as chat_router
from app.routers.credentials import router as credentials_router
from app.routers.files import router as files_router
from app.routers.memory import router as memory_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB tables on startup (SQLite or PostgreSQL)
    Base.metadata.create_all(bind=engine)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="GeminiGPT Multi-Model AI Platform",
        version="0.1.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(auth_router, prefix=settings.api_prefix)
    application.include_router(chat_router, prefix=settings.api_prefix)
    application.include_router(credentials_router, prefix=settings.api_prefix)
    application.include_router(memory_router, prefix=settings.api_prefix)
    application.include_router(files_router, prefix=settings.api_prefix)

    @application.get("/health")
    def health_check():
        return {
            "status": "healthy",
            "service": "geminigpt-backend",
            "env": settings.app_env,
        }

    return application


app = create_app()

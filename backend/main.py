from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI
from fastapi.staticfiles import StaticFiles

from backend.auth import current_user
from backend.database import upgrade_database
from backend.settings import load_settings

FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

# Every API route goes on this router, so none can be reached signed out.
api = APIRouter(prefix="/api", dependencies=[Depends(current_user)])


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    upgrade_database(load_settings().database_url)
    yield


def create_app(dist: Path = FRONTEND_DIST) -> FastAPI:
    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.include_router(api)
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True))
    return app


app = create_app()

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError

from backend import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    search,
    timeline,
)
from backend.auth import current_user
from backend.database import engine, upgrade_database
from backend.sample_data import fill_if_new
from backend.settings import load_settings

logger = logging.getLogger(__name__)
DEADLOCK = "40P01"
FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

# Every API route goes on this router, so none can be reached signed out.
api = APIRouter(prefix="/api", dependencies=[Depends(current_user)])


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


api.include_router(organizations.router)
api.include_router(contacts.router)
api.include_router(deals.router)
api.include_router(activities.router)
api.include_router(timeline.router)
api.include_router(dashboard.router)
api.include_router(search.router)


def refuse_api_address(request: Request) -> None:
    """Runs only when no route matched, so that a wrong API address is an error."""
    if f"{request.url.path}/".startswith("/api/"):
        raise HTTPException(404)


def linked_record_deleted(_request: Request, error: IntegrityError) -> JSONResponse:
    # Any other broken rule is a bug, and this is the only trace of it.
    logger.warning("Save refused by the database: %s", type(error.orig).__name__)
    message = (
        "Something this record links to has just been deleted. Reload and try again."
    )
    return JSONResponse({"detail": message}, status_code=409)


def same_records_changed(_request: Request, error: OperationalError) -> JSONResponse:
    """Postgres ends one of two saves that each wait for the other."""
    if getattr(error.orig, "sqlstate", None) != DEADLOCK:
        raise error
    logger.warning("Save ended by the database: deadlock")
    message = "Someone else was changing the same records. Try again."
    return JSONResponse({"detail": message}, status_code=409)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    upgrade_database(load_settings().database_url)
    fill_if_new(engine(), datetime.now(UTC))
    yield


def create_app(dist: Path = FRONTEND_DIST) -> FastAPI:
    app = FastAPI(
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        redirect_slashes=False,
    )
    app.include_router(api)
    app.exception_handler(IntegrityError)(linked_record_deleted)
    app.exception_handler(OperationalError)(same_records_changed)
    if dist.is_dir():
        # Gives index.html for an address inside the app, such as /organizations/5.
        pages = APIRouter(dependencies=[Depends(refuse_api_address)])
        pages.frontend("/", directory=dist)
        app.include_router(pages)
    return app


app = create_app()

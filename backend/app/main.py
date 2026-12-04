"""FastAPI application factory with Swagger UI (/docs), SQLite initialization, and monthly auto-reports."""
import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.v1.router import api_v1_router
from backend.app.core.config import get_settings
from backend.app.core.database import ensure_database_initialized, get_db
from backend.app.core.exceptions import register_exception_handlers
from backend.app.modules.health.router import router as health_router
from backend.app.modules.reports import service as reports_service


def _run_auto_report_check() -> None:
    if os.environ.get("INVENTORY_AUTO_REPORTS", "true").strip().lower() in ("0", "false", "no"):
        return
    gen = get_db()
    db = next(gen)
    try:
        reports_service.ensure_previous_month_auto_report(db)
    finally:
        gen.close()


async def _monthly_report_scheduler() -> None:
    while True:
        await asyncio.sleep(3600)
        _run_auto_report_check()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_database_initialized()
    _run_auto_report_check()
    task = asyncio.create_task(_monthly_report_scheduler())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title=settings.app_title,
        description=(
            "Modular REST API aligned 1-to-1 with the Electronics Inventory Management System UI: "
            "Dashboard & Search, Users/Issuers & RBAC Permissions, Inventory Master (Materials), "
            "Stock IN/OUT & BOM Issue Planner, Multi-BOM Products, and Automated Monthly Reports."
        ),
        version=settings.app_version,
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(application)
    application.include_router(health_router)
    application.include_router(api_v1_router, prefix=settings.api_v1_prefix)
    return application


app = create_app()

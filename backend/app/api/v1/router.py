"""API v1 router aggregating all UI-aligned feature modules."""
from fastapi import APIRouter

from backend.app.modules.auth.router import router as auth_router
from backend.app.modules.bom.router import router as bom_router
from backend.app.modules.dashboard.router import router as dashboard_router
from backend.app.modules.issue_planner.router import router as issue_planner_router
from backend.app.modules.materials.router import router as materials_router
from backend.app.modules.products.router import router as products_router
from backend.app.modules.reports.router import router as reports_router
from backend.app.modules.transactions.router import router as transactions_router
from backend.app.modules.users.router import router as users_router

api_v1_router = APIRouter()
api_v1_router.include_router(auth_router)
api_v1_router.include_router(dashboard_router)
api_v1_router.include_router(users_router)
api_v1_router.include_router(materials_router)
api_v1_router.include_router(transactions_router)
api_v1_router.include_router(issue_planner_router)
api_v1_router.include_router(products_router)
api_v1_router.include_router(bom_router)
api_v1_router.include_router(reports_router)

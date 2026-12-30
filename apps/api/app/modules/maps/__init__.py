from fastapi import APIRouter

from app.modules.maps.categories import router as categories_router
from app.modules.maps.countries import router as countries_router
from app.modules.maps.fields import router as fields_router
from app.modules.maps.reports import router as reports_router
from app.modules.maps.router import router

module_router = APIRouter()

module_router.include_router(router, prefix="/maps", tags=["Maps Module"])
module_router.include_router(
    countries_router, prefix="/countries", tags=["Maps Module"]
)
module_router.include_router(
    categories_router, prefix="/categories", tags=["Maps Module"]
)
module_router.include_router(fields_router, prefix="/fields", tags=["Maps Module"])
module_router.include_router(reports_router, prefix="/reports", tags=["Maps Module"])

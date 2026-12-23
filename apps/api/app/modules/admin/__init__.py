from fastapi import APIRouter, Depends

from app.modules.admin.auth import check_origin
from app.modules.admin.categories import router as categories_router
from app.modules.admin.fields import router as fields_router
from app.modules.admin.layers import router as layers_router
from app.modules.admin.rasters import router as rasters_router
from app.modules.admin.reports import router as reports_router
from app.modules.admin.router import router
from app.modules.admin.usage import router as usage_router

# Every admin route, login included, only accepts the configured frontend origin.
module_router = APIRouter(dependencies=[Depends(check_origin)])

module_router.include_router(router, prefix="/admin", tags=["Admin Module"])
module_router.include_router(
    layers_router, prefix="/admin/layers", tags=["Admin Module"]
)
module_router.include_router(
    categories_router, prefix="/admin/categories", tags=["Admin Module"]
)
module_router.include_router(
    reports_router, prefix="/admin/reports", tags=["Admin Module"]
)
module_router.include_router(
    fields_router, prefix="/admin/reports/{report_id}/fields", tags=["Admin Module"]
)
module_router.include_router(rasters_router, prefix="/admin", tags=["Admin Module"])
module_router.include_router(usage_router, prefix="/admin", tags=["Admin Module"])

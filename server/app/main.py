from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.dependencies import close_services, initialize_services
from app.api.routes.conversations import router as conversation_router
from app.api.routes.health import router as health_router
from app.api.routes.messages import router as message_router
from app.api.websocket import router as websocket_router
from app.core.config import get_settings
from app.core.database import initialize_database
from app.core.logging import get_logger


settings = get_settings()
LOGGER = get_logger("app.main")
app = FastAPI(title=settings.app_name)


@app.on_event("startup")
def on_startup() -> None:
    initialize_database()
    initialize_services()
    LOGGER.info("application started", extra={"environment": settings.environment})


@app.on_event("shutdown")
def on_shutdown() -> None:
    close_services()
    LOGGER.info("application stopped", extra={"environment": settings.environment})


@app.middleware("http")
async def log_requests(request: Request, call_next):
    LOGGER.info("http request", extra={"method": request.method, "path": request.url.path})
    response = await call_next(request)
    LOGGER.info(
        "http response",
        extra={"method": request.method, "path": request.url.path, "status_code": response.status_code},
    )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(conversation_router, prefix=settings.api_prefix)
app.include_router(message_router, prefix=settings.api_prefix)
app.include_router(websocket_router)

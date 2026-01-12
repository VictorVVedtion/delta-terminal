"""
Riverbit AI - FastAPI Application Entry Point

Main application module that configures and runs the FastAPI server.
"""

from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any, AsyncGenerator

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import __version__
from app.config.settings import settings
from app.core.exceptions import BaseAppException
from app.core.logging import setup_logging, get_logger, LogContext

# Initialize logger
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """
    Application lifespan manager.

    Handles startup and shutdown events:
    - Initialize logging
    - Connect to databases
    - Initialize services
    - Cleanup on shutdown
    """
    # Startup
    setup_logging()
    logger.info(
        "Starting Riverbit AI",
        version=__version__,
        environment=settings.ENVIRONMENT,
        debug=settings.DEBUG,
    )

    # TODO: Initialize database connections
    # TODO: Initialize Redis connection
    # TODO: Initialize agent services

    logger.info("Application startup complete")

    yield

    # Shutdown
    logger.info("Shutting down Riverbit AI")

    # TODO: Close database connections
    # TODO: Close Redis connection
    # TODO: Cleanup agent resources

    logger.info("Application shutdown complete")


def create_app() -> FastAPI:
    """
    Create and configure the FastAPI application instance.

    Returns:
        Configured FastAPI application
    """
    app = FastAPI(
        title=settings.APP_NAME,
        description=settings.APP_DESCRIPTION,
        version=settings.APP_VERSION,
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        openapi_url="/openapi.json" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # Configure CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
        allow_methods=settings.CORS_ALLOW_METHODS,
        allow_headers=settings.CORS_ALLOW_HEADERS,
    )

    # Register exception handlers
    register_exception_handlers(app)

    # Register routes
    register_routes(app)

    return app


def register_exception_handlers(app: FastAPI) -> None:
    """Register global exception handlers."""

    @app.exception_handler(BaseAppException)
    async def app_exception_handler(
        request: Request,
        exc: BaseAppException,
    ) -> JSONResponse:
        """Handle application-specific exceptions."""
        logger.error(
            f"Application error: {exc.message}",
            error_code=exc.error_code,
            status_code=exc.status_code,
            details=exc.details,
            path=str(request.url),
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=exc.to_dict(),
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        """Handle unexpected exceptions."""
        logger.exception(
            f"Unhandled exception: {str(exc)}",
            path=str(request.url),
            method=request.method,
        )

        # Don't expose internal errors in production
        message = str(exc) if settings.DEBUG else "An unexpected error occurred"

        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": message,
                }
            },
        )


def register_routes(app: FastAPI) -> None:
    """Register API routes and routers."""

    @app.get("/", tags=["Root"])
    async def root() -> dict[str, Any]:
        """Root endpoint with application information."""
        return {
            "name": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "description": settings.APP_DESCRIPTION,
            "status": "running",
        }

    @app.get("/health", tags=["Health"])
    async def health_check() -> dict[str, Any]:
        """
        Health check endpoint for monitoring and load balancers.

        Returns:
            Health status with component checks
        """
        # TODO: Add actual health checks for dependencies
        health_status = {
            "status": "healthy",
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "version": settings.APP_VERSION,
            "environment": settings.ENVIRONMENT,
            "checks": {
                "api": "healthy",
                # "database": "healthy",  # TODO: Implement
                # "redis": "healthy",      # TODO: Implement
                # "llm": "healthy",        # TODO: Implement
            },
        }

        return health_status

    @app.get("/ready", tags=["Health"])
    async def readiness_check() -> dict[str, Any]:
        """
        Readiness check for Kubernetes/container orchestration.

        Returns 200 if the service is ready to accept traffic.
        """
        # TODO: Check if all dependencies are connected
        return {
            "ready": True,
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

    # Register API routers
    from app.api.router import api_router
    app.include_router(api_router)


# Create application instance
app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        workers=settings.WORKERS if not settings.DEBUG else 1,
        log_level=settings.LOG_LEVEL.lower(),
    )

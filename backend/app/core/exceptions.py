"""Domain exceptions and global FastAPI exception handlers."""
import sqlite3

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse


class AppError(Exception):
    status_code: int = status.HTTP_400_BAD_REQUEST

    def __init__(self, detail: str):
        self.detail = detail
        super().__init__(detail)


class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT


class DomainValidationError(AppError):
    status_code = getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422)


class UnauthorizedError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED


class ForbiddenError(AppError):
    status_code = status.HTTP_403_FORBIDDEN


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if isinstance(exc, UnauthorizedError) else None
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail}, headers=headers)

    @app.exception_handler(sqlite3.IntegrityError)
    async def handle_sqlite_integrity(_request: Request, exc: sqlite3.IntegrityError) -> JSONResponse:
        message = str(exc)
        lower = message.lower()
        if (
            "unique constraint failed" in lower
            or "insufficient stock" in lower
            or "foreign key constraint failed" in lower
            or "previous bom row must be filled" in lower
            or "cannot be deleted" in lower
        ):
            code = status.HTTP_409_CONFLICT
        else:
            code = status.HTTP_400_BAD_REQUEST
        return JSONResponse(status_code=code, content={"detail": message})

    @app.exception_handler(ValueError)
    async def handle_value_error(_request: Request, exc: ValueError) -> JSONResponse:
        return JSONResponse(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
            content={"detail": str(exc)},
        )

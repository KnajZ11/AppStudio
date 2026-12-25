"""Ошибки, которые HTTP-слой превращает в аккуратные ответы."""
from __future__ import annotations


class AppError(Exception):
    status = 400


class NotFoundError(AppError):
    status = 404


class ConflictError(AppError):
    status = 409


class ValidationError(AppError):
    status = 422


class OpenCodeError(AppError):
    status = 502

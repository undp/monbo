from fastapi import HTTPException

from app.models.farms import ParseRefusal, ParseRefusalCode


def refuse(
    code: ParseRefusalCode, message: str, **params: str | int | float
) -> HTTPException:
    """The 400 of `/farms/parse`: a coded refusal the web translates."""
    refusal = ParseRefusal(code=code, message=message, params=params)
    return HTTPException(status_code=400, detail=refusal.model_dump())

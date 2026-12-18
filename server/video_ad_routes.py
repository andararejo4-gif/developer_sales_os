from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

import auth
import video_ad_production

router = APIRouter(prefix='/api/video-ad/production')


class ProductionBody(BaseModel):
    plan: dict
    confirm_paid: bool = False


@router.post('')
async def start_production(body: ProductionBody, _: str = Depends(auth.require_auth)):
    try:
        return await video_ad_production.start(body.plan, body.confirm_paid)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from None


@router.get('/{job_id}')
async def production_status(job_id: str, _: str = Depends(auth.require_auth)):
    try:
        return await video_ad_production.get(job_id)
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from None


@router.get('/{job_id}/{kind}')
async def production_file(job_id: str, kind: Literal['video', 'subtitle', 'qa'], _: str = Depends(auth.require_auth)):
    try:
        path = Path(await video_ad_production.file(job_id, kind))
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from None
    media_type = {'video': 'video/mp4', 'subtitle': 'application/x-subrip', 'qa': 'image/jpeg'}[kind]
    filename = {'video': 'iklan-60-detik.mp4', 'subtitle': 'iklan-60-detik.srt', 'qa': 'qa-kontak.jpg'}[kind]
    return FileResponse(path, media_type=media_type, filename=filename)

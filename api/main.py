"""Shaffof API (FastAPI). Contract: docs/00_API_contract.md. Run: uvicorn api.main:app --port 8000"""
from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, FastAPI, File, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

import config
from api import db, store, views

app = FastAPI(title="Shaffof API", version="0.1.0",
              description="ИИ-ассистент антикартельного следователя: сигналы сговора на госзакупках")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
                   allow_origin_regex=r"http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+):\d+",
                   allow_methods=["*"], allow_headers=["*"])
r = APIRouter(prefix="/api/v1")


@app.middleware("http")
async def mask_name_keys(request: Request, call_next):
    """Privacy under X-Demo-Mask (default on): company keys 'name:<real normalized name>' are replaced by stable
    pseudonyms in every /api/v1 JSON response, so real names never reach URLs, graph nodes, group members, CSV
    exports. One place for all endpoints; response formats and field names are unchanged."""
    response = await call_next(request)
    if (not request.url.path.startswith("/api/v1") or not mask_on(request.headers.get("X-Demo-Mask"))
            or "application/json" not in response.headers.get("content-type", "")):
        return response
    body = b"".join([chunk async for chunk in response.body_iterator])
    try:
        data = json.loads(body)
    except ValueError:
        return Response(content=body, status_code=response.status_code, media_type=response.media_type)
    out = json.dumps(store.get().mask_json(data), ensure_ascii=False).encode()
    headers = {k: v for k, v in response.headers.items() if k.lower() not in ("content-length", "content-type")}
    return Response(content=out, status_code=response.status_code, headers=headers, media_type="application/json")


class ApiErr(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


@app.exception_handler(ApiErr)
async def _api_err(_: Request, e: ApiErr):
    return JSONResponse(status_code=e.status, content={"error": {"code": e.code, "message": e.message}})


@app.exception_handler(HTTPException)
async def _http_err(_: Request, e: HTTPException):
    return JSONResponse(status_code=e.status_code, content={"error": {"code": "http_error", "message": str(e.detail)}})


def mask_on(x_demo_mask: str | None) -> bool:
    """Masked unless the client explicitly sends X-Demo-Mask: 0."""
    return x_demo_mask != "0"


Mask = Header(default=None, alias="X-Demo-Mask")


# ---------------------------------------------------------------- read endpoints
@r.get("/health")
def health():
    return views.health(store.get())


@r.get("/dashboard/summary")
def dashboard():
    return views.dashboard(store.get())


@r.get("/alerts")
def alerts(level: Literal["high", "medium", "low"] | None = None, category: str | None = None,
           region: str | None = None, from_: str | None = Query(None, alias="from"), to: str | None = None,
           sort: str = "-risk", limit: int = Query(50, ge=1, le=500), offset: int = Query(0, ge=0),
           x_demo_mask: str | None = Mask):
    return views.alerts(store.get(), mask_on(x_demo_mask), level, category, region, from_, to, sort, limit, offset)


@r.get("/tenders/{tender_id}")
def tender(tender_id: str, x_demo_mask: str | None = Mask):
    t = views.tender(store.get(), tender_id, mask_on(x_demo_mask))
    if t is None:
        raise ApiErr(404, "not_found", f"Тендер {tender_id} не найден в окне анализа")
    return t


@r.get("/groups/{group_id}")
def group(group_id: str, x_demo_mask: str | None = Mask):
    g = views.group(store.get(), group_id, mask_on(x_demo_mask))
    if g is None:
        raise ApiErr(404, "not_found", f"Группа {group_id} не найдена")
    return g


@r.get("/graph")
def graph(center: str, depth: int = Query(2, ge=1, le=3), min_shared: int = Query(2, ge=1),
          x_demo_mask: str | None = Mask):
    g = views.graph(store.get(), store.get().resolve_key(center), depth, min_shared, mask_on(x_demo_mask))
    if g is None:
        raise ApiErr(404, "not_found", f"Компания {center} не найдена в графе")
    return g


@r.get("/companies/{key}")
def company(key: str, x_demo_mask: str | None = Mask):
    c = views.company(store.get(), store.get().resolve_key(key), mask_on(x_demo_mask))
    if c is None:
        raise ApiErr(404, "not_found", f"Компания {key} не найдена")
    return c


@r.get("/market/overview")
def market(category: str | None = None, x_demo_mask: str | None = Mask):
    return views.market(store.get(), mask_on(x_demo_mask), category)


@r.get("/validation")
def validation():
    if not config.METRICS.exists():
        raise ApiErr(404, "not_ready", "validation/metrics.json ещё не создан (make metrics)")
    m = json.loads(config.METRICS.read_text())
    ex = config.MODELS / "explainability.json"         # ml/explain.py (make score); additive block
    if ex.exists():
        e = json.loads(ex.read_text())
        m["explainability"] = e["items"]                 # [{model, feature, label_ru, importance}]
        m["explainability_method"] = e["method"]
    return m


# ---------------------------------------------------------------- daily pipeline + model lifecycle
@r.get("/pipeline/status")
def pipeline_status():
    return views.pipeline_status(store.get())


@r.get("/model/info")
def model_info():
    from pipeline import lifecycle
    return lifecycle.model_info()


# ---------------------------------------------------------------- dossier
@r.post("/tenders/{tender_id}/dossier")
def make_dossier(tender_id: str, lang: Literal["ru", "uz"] = "ru", use_llm: bool = False,
                 x_demo_mask: str | None = Mask):
    from dossier import build as dossier_build
    d = dossier_build.create(store.get(), tender_id, lang, use_llm, mask_on(x_demo_mask))
    if d is None:
        raise ApiErr(404, "not_found", f"Тендер {tender_id} не найден")
    return d


@r.get("/dossiers/{dossier_id}")
def get_dossier(dossier_id: str, x_demo_mask: str | None = Mask):
    d = db.get_dossier(dossier_id)
    if d is None:
        raise ApiErr(404, "not_found", f"Досье {dossier_id} не найдено")
    if mask_on(x_demo_mask):        # a dossier made with the mask off keeps real names in its text: scrub them
        s = store.get()
        d = s.mask_json(d, s.lot_party_names(d["tender_id"]))
    return d


# ---------------------------------------------------------------- feedback
class FeedbackIn(BaseModel):
    verdict: Literal["confirmed", "false_alarm", "needs_more"]
    comment: str = ""


@r.post("/tenders/{tender_id}/feedback")
def feedback(tender_id: str, body: FeedbackIn):
    if tender_id not in store.get().lots_idx.index:
        raise ApiErr(404, "not_found", f"Тендер {tender_id} не найден")
    total = db.add_feedback(tender_id, body.verdict, body.comment)
    return {"ok": True, "feedback_total": total}


# ---------------------------------------------------------------- documents (layer D, demo files)
@r.post("/documents/check")
async def documents_check(files: list[UploadFile] = File(...)):
    from detectors import documents
    if not 2 <= len(files) <= 10:
        raise ApiErr(400, "bad_request", "Нужно от 2 до 10 файлов docx/pdf")
    blobs = [(f.filename or f"file_{i}", await f.read()) for i, f in enumerate(files)]
    return documents.check(blobs)


# ---------------------------------------------------------------- demo admin (not in the contract yet)
@r.post("/admin/retrain")
def retrain():
    """Feedback -> extra labeled rows -> retrain bid models -> rescore -> reload the store."""
    from ml import retrain as rt
    from pipeline import lifecycle
    res = rt.main(rescore=True)
    lifecycle.current_version("Переобучение на отметках инспекторов (вручную)")
    store.reload()
    return res


app.include_router(r)


@app.on_event("startup")
def _start_scheduler():
    from api import scheduler
    scheduler.start()       # only with SHAFFOF_SCHEDULER=1


@app.get("/")
def root():
    return {"name": config.PRODUCT, "docs": "/docs", "api": "/api/v1"}

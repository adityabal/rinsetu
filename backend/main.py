"""
SIH26092 - RinSetu Backend API
Run with:  uvicorn main:app --reload --port 8000
Docs:      http://localhost:8000/docs

Endpoint groups
  Core PS modules   POST /recommend  POST /calculate-emi  POST /locate-partners
  Scheme assistant  POST /chat  POST /schemes/match  GET /schemes
  Identity sandbox  POST /aadhaar/otp/send  POST /aadhaar/otp/verify  POST /aadhaar/category
  Accounts          POST /auth/register  POST /auth/login  GET /auth/me  POST /auth/logout ...
  Assessments       GET/POST /assessments  GET/DELETE /assessments/{id}
"""

from typing import Optional
import settings  # noqa: F401  (loads backend/.env before anything reads os.environ)

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import aadhaar as aadhaar_mod
import auth as auth_mod
from chatbot import chat as chat_reply, llm_available
from db import init_db
from financial_calculator import CalculatorError, calculate_emi
from inference import EDUCATION_STATUSES, MODEL_STATUS, PROJECT_TYPES, SCHEME_INFO, recommend_scheme
from partner_locator import DEMO_LOCATION, locate_partners, partner_directory_summary
from schemes_kb import list_schemes, match_schemes

app = FastAPI(
    title="RinSetu — SIH26092 Channel Finance Assistant API",
    version="2.0.0",
    description="Smart scheme recommender, EMI calculator, geo-spatial partner locator, "
                "category-aware scheme assistant and an Aadhaar/DigiLocker verification sandbox.",
)

# Wide open for the hackathon demo -- restrict allow_origins before any real deployment.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
def _startup():
    init_db()


# --------------------------------------------------------------------------
# Auth helpers
# --------------------------------------------------------------------------
def _bearer(authorization: Optional[str]) -> Optional[str]:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    user = auth_mod.user_from_token(_bearer(authorization))
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in to continue.")
    return user


def optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    return auth_mod.user_from_token(_bearer(authorization))


# --------------------------------------------------------------------------
# Schemas
# --------------------------------------------------------------------------
class RecommendRequest(BaseModel):
    project_type: str
    estimated_cost: float
    annual_income: float
    education_status: str
    lang: str = "en"
    category: Optional[str] = None
    gender: Optional[str] = None


class LocateRequest(BaseModel):
    user_lat: Optional[float] = None
    user_lon: Optional[float] = None
    latitude: Optional[float] = None       # accepted aliases
    longitude: Optional[float] = None
    recommended_scheme: str
    radius_km: float = 50.0
    lang: str = "en"


class EmiRequest(BaseModel):
    scheme: str
    principal: float
    tenure_months: int
    annual_rate_percent: Optional[float] = None
    annual_rate: Optional[float] = None    # accepted alias
    moratorium_months: int = 0
    include_schedule: bool = True


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    lang: str = "en"
    profile: dict = Field(default_factory=dict)
    history: list[dict] = Field(default_factory=list)


class MatchRequest(BaseModel):
    profile: dict = Field(default_factory=dict)
    lang: str = "en"
    limit: int = 8


class OtpSendRequest(BaseModel):
    aadhaar_number: str
    mobile: Optional[str] = None
    name: Optional[str] = None
    gender: Optional[str] = None
    dob: Optional[str] = None


class OtpVerifyRequest(BaseModel):
    txn_id: str
    otp: str


class CategoryRequest(BaseModel):
    txn_id: str


class RegisterRequest(BaseModel):
    name: str
    phone: str
    password: str
    email: Optional[str] = None
    aadhaar_txn_id: Optional[str] = None
    category_declared: Optional[str] = None
    gender: Optional[str] = None


class LoginRequest(BaseModel):
    identifier: str
    password: str


class LinkAadhaarRequest(BaseModel):
    aadhaar_txn_id: str
    category_declared: Optional[str] = None


class DeclareCategoryRequest(BaseModel):
    category: str


class AssessmentRequest(BaseModel):
    id: str
    payload: dict


# --------------------------------------------------------------------------
# Health & metadata
# --------------------------------------------------------------------------
@app.get("/health")
def health():
    return {
        "status": "ok",
        "version": app.version,
        "sandbox": aadhaar_mod.SANDBOX_MODE,
        "chat_engine": f"hybrid (rules + llm:{llm_available()})" if llm_available() else "rules",
        "model": MODEL_STATUS,
    }


@app.get("/meta")
def meta():
    """Vocabularies and policy facts the frontend needs to render forms honestly."""
    return {
        "project_types": PROJECT_TYPES,
        "education_statuses": EDUCATION_STATUSES,
        "schemes": {k: v for k, v in SCHEME_INFO.items() if k != "not_eligible"},
        "partners": partner_directory_summary(),
        "demo_location": DEMO_LOCATION,
        "sandbox": aadhaar_mod.SANDBOX_MODE,
        "languages": ["en", "hi"],
    }


# --------------------------------------------------------------------------
# Core PS modules
# --------------------------------------------------------------------------
@app.post("/recommend")
def recommend(req: RecommendRequest, user: Optional[dict] = Depends(optional_user)):
    if req.project_type not in PROJECT_TYPES:
        raise HTTPException(status_code=400, detail=f"project_type must be one of {PROJECT_TYPES}")
    if req.education_status not in EDUCATION_STATUSES:
        raise HTTPException(status_code=400, detail=f"education_status must be one of {EDUCATION_STATUSES}")
    if req.estimated_cost <= 0:
        raise HTTPException(status_code=400, detail="estimated_cost must be greater than zero")
    if req.annual_income < 0:
        raise HTTPException(status_code=400, detail="annual_income cannot be negative")
    category = req.category or (user or {}).get("category")
    gender = req.gender or (user or {}).get("gender")
    result = recommend_scheme(
        project_type=req.project_type, estimated_cost=req.estimated_cost,
        annual_income=req.annual_income, education_status=req.education_status,
        lang=req.lang, category=category, gender=gender,
    )
    # Category-aware companion schemes for the "Schemes for you" panel.
    matches = match_schemes({
        "category": category, "gender": gender, "project_type": req.project_type,
        "estimated_cost": req.estimated_cost, "annual_income": req.annual_income,
        "education_status": req.education_status, "recommended_scheme": result["recommended_scheme"],
    }, lang=req.lang, limit=6)
    result["related_schemes"] = matches["schemes"]
    result["nodal_corporation"] = matches["corporation"]
    result["excluded_schemes"] = matches["excluded"]
    return result


@app.post("/calculate-emi")
def calculate(req: EmiRequest):
    rate = req.annual_rate_percent if req.annual_rate_percent is not None else req.annual_rate
    try:
        return calculate_emi(
            scheme=req.scheme, principal=req.principal, tenure_months=req.tenure_months,
            annual_rate_percent=rate, moratorium_months=req.moratorium_months,
            include_schedule=req.include_schedule,
        )
    except CalculatorError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except (ZeroDivisionError, OverflowError, ValueError) as e:
        raise HTTPException(status_code=400, detail=f"Could not compute EMI: {e}")


@app.post("/locate-partners")
def locate(req: LocateRequest):
    lat = req.user_lat if req.user_lat is not None else req.latitude
    lon = req.user_lon if req.user_lon is not None else req.longitude
    if lat is None or lon is None:
        raise HTTPException(status_code=400, detail="user_lat and user_lon are required")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(status_code=400, detail="Coordinates are out of range")
    if req.recommended_scheme not in SCHEME_INFO or req.recommended_scheme == "not_eligible":
        raise HTTPException(status_code=400, detail="recommended_scheme must be micro_finance, term_loan or educational_loan")
    radius = max(1.0, min(float(req.radius_km), 500.0))
    partners = locate_partners(user_lat=lat, user_lon=lon, recommended_scheme=req.recommended_scheme,
                               radius_km=radius, lang=req.lang)
    return partners


@app.get("/partners/summary")
def partners_summary():
    return partner_directory_summary()


# --------------------------------------------------------------------------
# Scheme assistant
# --------------------------------------------------------------------------
@app.post("/chat")
def chat(req: ChatRequest, user: Optional[dict] = Depends(optional_user)):
    profile = dict(req.profile)
    if user:
        profile.setdefault("name", user["name"].split(" ")[0])
        profile.setdefault("category", user.get("category"))
        profile.setdefault("category_verified", bool(user.get("category_verified")))
        profile.setdefault("category_source", user.get("category_source"))
        profile.setdefault("gender", user.get("gender"))
        profile.setdefault("state", user.get("state") or "Odisha")
    return chat_reply(req.message, profile=profile, history=req.history, lang=req.lang)


@app.post("/schemes/match")
def schemes_match(req: MatchRequest, user: Optional[dict] = Depends(optional_user)):
    profile = dict(req.profile)
    if user:
        profile.setdefault("category", user.get("category"))
        profile.setdefault("gender", user.get("gender"))
        profile.setdefault("state", user.get("state") or "Odisha")
    return match_schemes(profile, lang=req.lang, limit=max(1, min(req.limit, 20)))


@app.get("/schemes")
def schemes(category: Optional[str] = None, lang: str = "en"):
    return list_schemes(category, lang)


# --------------------------------------------------------------------------
# Aadhaar / DigiLocker sandbox
# --------------------------------------------------------------------------
@app.get("/sandbox/demo-identities")
def demo_identities():
    if not aadhaar_mod.SANDBOX_MODE:
        raise HTTPException(status_code=404, detail="Sandbox is disabled")
    return {"sandbox": True, "identities": aadhaar_mod.demo_identities()}


@app.post("/aadhaar/validate")
def aadhaar_validate(req: OtpSendRequest):
    try:
        num = aadhaar_mod.validate_aadhaar_format(req.aadhaar_number)
    except aadhaar_mod.AadhaarFormatError as e:
        return {"valid": False, "message": str(e)}
    return {"valid": True, "aadhaar_masked": aadhaar_mod.mask_aadhaar(num)}


@app.post("/aadhaar/otp/send")
def aadhaar_send_otp(req: OtpSendRequest):
    try:
        return aadhaar_mod.send_otp(req.aadhaar_number, req.mobile, req.name, req.gender, req.dob)
    except aadhaar_mod.AadhaarFormatError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/aadhaar/otp/verify")
def aadhaar_verify_otp(req: OtpVerifyRequest):
    try:
        return aadhaar_mod.verify_otp(req.txn_id, req.otp)
    except aadhaar_mod.AadhaarFormatError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/aadhaar/category")
def aadhaar_category(req: CategoryRequest):
    try:
        return aadhaar_mod.fetch_caste_certificate(req.txn_id)
    except aadhaar_mod.AadhaarFormatError as e:
        raise HTTPException(status_code=400, detail=str(e))


# --------------------------------------------------------------------------
# Accounts
# --------------------------------------------------------------------------
def _auth_call(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except auth_mod.AuthError as e:
        raise HTTPException(status_code=e.status, detail=str(e))


@app.post("/auth/register")
def auth_register(req: RegisterRequest):
    return _auth_call(auth_mod.register, req.name, req.phone, req.password, req.email,
                      req.aadhaar_txn_id, req.category_declared, req.gender)


@app.post("/auth/login")
def auth_login(req: LoginRequest):
    return _auth_call(auth_mod.login, req.identifier, req.password)


@app.get("/auth/me")
def auth_me(user: dict = Depends(current_user)):
    return auth_mod.public_user(user)


@app.post("/auth/logout")
def auth_logout(authorization: Optional[str] = Header(default=None)):
    auth_mod.logout(_bearer(authorization))
    return {"ok": True}


@app.post("/auth/link-aadhaar")
def auth_link_aadhaar(req: LinkAadhaarRequest, user: dict = Depends(current_user)):
    return _auth_call(auth_mod.link_aadhaar, user["id"], req.aadhaar_txn_id, req.category_declared)


@app.post("/auth/category")
def auth_declare_category(req: DeclareCategoryRequest, user: dict = Depends(current_user)):
    return _auth_call(auth_mod.set_declared_category, user["id"], req.category)


# --------------------------------------------------------------------------
# Assessment history
# --------------------------------------------------------------------------
@app.get("/assessments")
def assessments_list(user: dict = Depends(current_user)):
    return auth_mod.list_assessments(user["id"])


@app.post("/assessments")
def assessments_save(req: AssessmentRequest, user: dict = Depends(current_user)):
    return auth_mod.save_assessment(user["id"], req.id, req.payload)


@app.get("/assessments/{assessment_id}")
def assessments_get(assessment_id: str, user: dict = Depends(current_user)):
    rec = auth_mod.get_assessment(user["id"], assessment_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return rec


@app.delete("/assessments/{assessment_id}")
def assessments_delete(assessment_id: str, user: dict = Depends(current_user)):
    if not auth_mod.delete_assessment(user["id"], assessment_id):
        raise HTTPException(status_code=404, detail="Assessment not found")
    return {"ok": True}

"""
SIH26092 - Smart Scheme Recommender (inference module)

POST /recommend  { project_type, estimated_cost, annual_income, education_status, lang?, category?, gender? }
  -> { recommended_scheme, confidence_score, decision_source, reasoning, ... scheme facts ... }

Design: PS-defined hard cut-offs are enforced as explicit RULES (never delegated to
the model). The RandomForest only chooses between the *valid* scheme families once
the rule gates have passed. Every response says whether the decision came from a
rule or from the model (decision_source) so the number shown as "confidence" is
never mistaken for a model probability when it is really a fixed policy outcome.
"""

from typing import Optional
import os
import warnings

import joblib
import numpy as np
import pandas as pd

warnings.filterwarnings("ignore", category=UserWarning)  # sklearn version chatter on load

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "scheme_recommender_model.joblib")

# The pickled RandomForest is the primary engine. If it cannot be unpickled on
# the host (e.g. a scikit-learn version far from the one it was trained with),
# fall back to a transparent rule-based scorer so the API keeps working and
# every response says so via decision_source = "rule:fallback_model_unavailable".
try:
    _model = joblib.load(MODEL_PATH)
    MODEL_STATUS = "loaded"
except Exception as _e:  # noqa: BLE001 - any unpickling problem must not kill the API
    _model = None
    MODEL_STATUS = f"unavailable ({type(_e).__name__}: {_e})"
    print(f"[inference] WARNING: could not load {MODEL_PATH}: {_e}\n"
          f"[inference] Using the rule-based fallback scorer. Install scikit-learn>=1.4 to use the model.")

# --------------------------------------------------------------------------
# Problem-statement policy constants (SIH26092)
# --------------------------------------------------------------------------
INCOME_CEILING = 500_000            # annual family income up to Rs 5.00 lakh
MICRO_FINANCE_MAX_PROJECT = 140_000  # Micro Finance Scheme: small projects up to Rs 1.40 lakh
TERM_LOAN_MAX_PROJECT = 5_000_000    # Term Loan: larger projects up to Rs 50.00 lakh
MAX_SCHEME_LIMIT = TERM_LOAN_MAX_PROJECT
FINANCING_SHARE = 0.90               # NSFDC finances up to 90% of project / course cost

# Categorical vocabularies the model was trained on (OneHotEncoder categories).
PROJECT_TYPES = [
    "small_business", "trade", "services", "manufacturing", "agriculture",
    "higher_education", "vocational_training",
]
EDUCATION_STATUSES = ["not_applicable", "pursuing", "vocational"]
COURSE_PROJECT_TYPES = ("higher_education", "vocational_training")

# --------------------------------------------------------------------------
# Scheme facts. PS boundaries + official NSFDC pattern of finance (nsfdc.nic.in,
# consolidated scheme page, checked Aug 2026). Rates are what the beneficiary pays.
# --------------------------------------------------------------------------
SCHEME_INFO = {
    "micro_finance": {
        "official_name": "NSFDC Micro Finance Scheme (MFS) / Aajeevika Microfinance Yojana",
        "max_project_cost": MICRO_FINANCE_MAX_PROJECT,   # unit cost up to Rs 1.40 lakh
        "max_loan_amount": 125_000,                       # 90% of Rs 1.40 lakh
        "max_limit": MICRO_FINANCE_MAX_PROJECT,           # backward-compatible field
        "interest_rate": "6.5% - 8%",
        "rate_min": 6.5,
        "rate_max": 8.0,
        "default_rate": 6.5,
        "moratorium": "3 months",
        "moratorium_months": 3,
        "tenure_max_months": 36,
        "default_tenure_months": 36,
        "channel_partners": ["SCA", "RRB", "NBFC-MFI"],
    },
    "term_loan": {
        "official_name": "NSFDC Term Loan (Suvidha up to Rs 10 lakh / Utkarsh up to Rs 50 lakh)",
        "max_project_cost": TERM_LOAN_MAX_PROJECT,        # project cost up to Rs 50 lakh
        "max_loan_amount": 4_500_000,                     # 90% of Rs 50 lakh
        "max_limit": TERM_LOAN_MAX_PROJECT,
        "interest_rate": "6.5% - 10%",
        "rate_min": 6.5,
        "rate_max": 10.0,
        "default_rate": 8.0,
        "moratorium": "6 months",
        "moratorium_months": 6,
        "tenure_max_months": 84,
        "default_tenure_months": 60,
        "channel_partners": ["SCA", "PSB", "RRB"],
    },
    "educational_loan": {
        "official_name": "NSFDC Educational Loan Scheme (ELS)",
        "max_project_cost": None,                         # no PS cap on course cost
        "max_loan_amount": 4_000_000,                     # Rs 40 lakh or 90% of course fee
        "max_limit": 4_000_000,
        "interest_rate": "6.5% - 8%",
        "rate_min": 6.5,
        "rate_max": 8.0,
        "default_rate": 6.5,
        "moratorium": "12 months (course duration + grace period)",
        "moratorium_months": 12,
        "tenure_max_months": 144,
        "default_tenure_months": 84,
        "channel_partners": ["SCA", "PSB"],
    },
    "not_eligible": {
        "official_name": None,
        "max_project_cost": None,
        "max_loan_amount": None,
        "max_limit": None,
        "interest_rate": None,
        "rate_min": None,
        "rate_max": None,
        "default_rate": None,
        "moratorium": None,
        "moratorium_months": None,
        "tenure_max_months": None,
        "default_tenure_months": None,
        "channel_partners": [],
    },
}

MORATORIUM_HI = {
    "micro_finance": "3 महीने",
    "term_loan": "6 महीने",
    "educational_loan": "12 महीने (पाठ्यक्रम अवधि + छूट अवधि)",
}

# Reason *codes* are stable and language-independent; the display string is
# looked up per language so the frontend never has to hard-code copy.
REASON_STRINGS = {
    "en": {
        "micro_finance": "Estimated project cost is within the Rs 1.40 lakh Micro Finance limit, so the Micro Finance Scheme (via SCAs / RRBs / NBFC-MFIs) is the best fit.",
        "term_loan": "Estimated project cost is above the Rs 1.40 lakh Micro Finance limit but within the Rs 50 lakh Term Loan range.",
        "educational_loan": "Your education status indicates an active or vocational course, which matches the Educational Loan Scheme.",
        "not_eligible_income": "Annual family income is above the Rs 5.00 lakh ceiling for concessional NSFDC schemes. You may still qualify for schemes without an income ceiling (e.g. PM MUDRA, PMEGP).",
        "not_eligible_cost": "Requested project cost exceeds the Rs 50 lakh ceiling of the largest concessional scheme (Term Loan). Consider splitting the project or a bank/Stand-Up India loan.",
        "not_eligible": "The application does not meet the eligibility conditions of the concessional schemes.",
        "rule_micro_finance_limit": "Project cost is above Rs 1.40 lakh, so the Micro Finance Scheme cannot apply; the Term Loan Scheme is recommended instead.",
    },
    "hi": {
        "micro_finance": "अनुमानित परियोजना लागत ₹1.40 लाख की माइक्रो फाइनेंस सीमा के भीतर है, इसलिए माइक्रो फाइनेंस योजना (SCA / RRB / NBFC-MFI के माध्यम से) सबसे उपयुक्त है।",
        "term_loan": "अनुमानित परियोजना लागत ₹1.40 लाख की माइक्रो फाइनेंस सीमा से अधिक है, लेकिन ₹50 लाख की टर्म लोन सीमा के भीतर है।",
        "educational_loan": "आपकी शिक्षा स्थिति एक सक्रिय या व्यावसायिक पाठ्यक्रम दर्शाती है, जो शिक्षा ऋण योजना से मेल खाती है।",
        "not_eligible_income": "वार्षिक पारिवारिक आय रियायती NSFDC योजनाओं की ₹5.00 लाख की सीमा से अधिक है। आप बिना आय-सीमा वाली योजनाओं (जैसे PM मुद्रा, PMEGP) के लिए पात्र हो सकते हैं।",
        "not_eligible_cost": "अनुरोधित परियोजना लागत सबसे बड़ी रियायती योजना (टर्म लोन) की ₹50 लाख की सीमा से अधिक है। परियोजना को विभाजित करने या बैंक / स्टैंड-अप इंडिया ऋण पर विचार करें।",
        "not_eligible": "आवेदन रियायती योजनाओं की पात्रता शर्तों को पूरा नहीं करता।",
        "rule_micro_finance_limit": "परियोजना लागत ₹1.40 लाख से अधिक है, इसलिए माइक्रो फाइनेंस योजना लागू नहीं हो सकती; इसके बजाय टर्म लोन योजना की सिफारिश की जाती है।",
    },
}

# Kept for backward compatibility with any code importing this name.
REASONING_TEMPLATES = REASON_STRINGS["en"]

DECISION_EXPLANATIONS = {
    "en": {
        "model": "Chosen by the RandomForest recommender (300 trees) trained on scheme-allocation patterns; the score is the model's class probability.",
        "rule:income_ceiling": "Fixed policy rule from the scheme guidelines (income ceiling). Not a model prediction.",
        "rule:cost_exceeds_max_scheme_limit": "Fixed policy rule from the scheme guidelines (maximum project cost). Not a model prediction.",
        "rule:cost_above_micro_finance_limit": "Model output adjusted by a policy rule: Micro Finance cannot exceed Rs 1.40 lakh project cost.",
        "rule:fallback_model_unavailable": "The trained model could not be loaded on this machine, so the guideline rules decided (education status, then the Rs 1.40 lakh Micro Finance cut-off).",
    },
    "hi": {
        "model": "RandomForest अनुशंसा मॉडल (300 ट्री) द्वारा चुना गया; स्कोर मॉडल की वर्ग-संभावना है।",
        "rule:income_ceiling": "योजना दिशानिर्देशों का निश्चित नियम (आय सीमा)। यह मॉडल का अनुमान नहीं है।",
        "rule:cost_exceeds_max_scheme_limit": "योजना दिशानिर्देशों का निश्चित नियम (अधिकतम परियोजना लागत)। यह मॉडल का अनुमान नहीं है।",
        "rule:cost_above_micro_finance_limit": "मॉडल आउटपुट को नीति नियम द्वारा समायोजित किया गया: माइक्रो फाइनेंस ₹1.40 लाख से अधिक परियोजना लागत पर लागू नहीं होता।",
        "rule:fallback_model_unavailable": "प्रशिक्षित मॉडल इस मशीन पर लोड नहीं हो सका, इसलिए दिशानिर्देश नियमों ने निर्णय लिया (शिक्षा स्थिति, फिर ₹1.40 लाख माइक्रो फाइनेंस सीमा)।",
    },
}


def _strings(lang: str) -> dict:
    return REASON_STRINGS.get(lang, REASON_STRINGS["en"])


def _fallback_probabilities(project_type: str, estimated_cost: float,
                            annual_income: float, education_status: str) -> dict:
    """Deterministic scorer mirroring the guideline cut-offs the model learned."""
    if education_status in ("pursuing", "vocational") or project_type in ("higher_education", "vocational_training"):
        return {"educational_loan": 0.9, "micro_finance": 0.05, "term_loan": 0.05, "not_eligible": 0.0}
    if estimated_cost <= MICRO_FINANCE_MAX_PROJECT:
        return {"micro_finance": 0.9, "term_loan": 0.1, "educational_loan": 0.0, "not_eligible": 0.0}
    return {"term_loan": 0.9, "micro_finance": 0.1, "educational_loan": 0.0, "not_eligible": 0.0}


def _model_probabilities(project_type: str, estimated_cost: float,
                         annual_income: float, education_status: str) -> dict:
    if _model is None:
        return _fallback_probabilities(project_type, estimated_cost, annual_income, education_status)
    sample = pd.DataFrame([{
        "project_type": project_type,
        "estimated_cost": float(estimated_cost),
        "annual_income": float(annual_income),
        "education_status": education_status,
    }])
    probs = _model.predict_proba(sample)[0]
    return {cls: float(p) for cls, p in zip(_model.classes_, probs)}


def recommend_scheme(project_type: str, estimated_cost: float,
                      annual_income: float, education_status: str,
                      lang: str = "en", category: Optional[str] = None,
                      gender: Optional[str] = None) -> dict:
    """Return the scheme recommendation plus every fact the UI needs to render it."""
    lang = lang if lang in REASON_STRINGS else "en"
    strings = _strings(lang)
    estimated_cost = float(estimated_cost)
    annual_income = float(annual_income)
    warnings_out: list[str] = []

    # ---- Input coherence ------------------------------------------------------
    # education_status only carries meaning for a course loan. The UI keeps the two
    # fields coherent; API callers get the same normalisation, stated in `warnings`,
    # so the model never sees a contradictory profile (e.g. services + pursuing).
    is_course = project_type in COURSE_PROJECT_TYPES
    if is_course and education_status == "not_applicable":
        education_status = "vocational" if project_type == "vocational_training" else "pursuing"
        warnings_out.append(
            f"education_status set to '{education_status}' because the project type is a course."
            if lang == "en" else
            f"परियोजना प्रकार एक पाठ्यक्रम है, इसलिए शिक्षा स्थिति '{education_status}' मानी गई।"
        )
    elif not is_course and education_status != "not_applicable":
        education_status = "not_applicable"
        warnings_out.append(
            "education_status set to 'not_applicable' because the project type is a business, not a course."
            if lang == "en" else
            "परियोजना प्रकार व्यवसाय है, पाठ्यक्रम नहीं, इसलिए शिक्षा स्थिति 'लागू नहीं' मानी गई।"
        )

    # ---- Hard eligibility gates (PS cut-offs) ---------------------------------
    if annual_income > INCOME_CEILING:
        scheme, confidence = "not_eligible", 1.0
        decision_source, reason_code = "rule:income_ceiling", "not_eligible_income"
        class_probabilities = None
    elif estimated_cost > MAX_SCHEME_LIMIT:
        scheme, confidence = "not_eligible", 1.0
        decision_source, reason_code = "rule:cost_exceeds_max_scheme_limit", "not_eligible_cost"
        class_probabilities = None
    else:
        # ---- Model decides between the VALID scheme families ------------------
        probs = _model_probabilities(project_type, estimated_cost, annual_income, education_status)
        # The gates above are the only legitimate source of "not_eligible". The
        # model was trained with that class too, and near the Rs 5 lakh income
        # boundary it can emit it (verified: income 4,99,999 -> not_eligible 73%).
        # Mask it out and renormalise so the model only ranks real options.
        valid = {k: v for k, v in probs.items() if k != "not_eligible"}
        total = sum(valid.values()) or 1.0
        valid = {k: v / total for k, v in valid.items()}
        scheme = max(valid, key=valid.get)
        confidence = valid[scheme]
        decision_source, reason_code = ("model" if _model is not None else "rule:fallback_model_unavailable"), scheme
        class_probabilities = {k: round(v, 4) for k, v in valid.items()}

        # Policy guard: Micro Finance is capped at Rs 1.40 lakh project cost.
        if scheme == "micro_finance" and estimated_cost > MICRO_FINANCE_MAX_PROJECT:
            scheme = "term_loan"
            confidence = max(valid.get("term_loan", 0.0), 0.5)
            decision_source, reason_code = "rule:cost_above_micro_finance_limit", "rule_micro_finance_limit"

    info = SCHEME_INFO[scheme]
    moratorium_display = MORATORIUM_HI.get(scheme, info["moratorium"]) if lang == "hi" else info["moratorium"]

    # ---- Financing facts for the recommended scheme -----------------------------
    eligible_loan_amount = None
    funding_gap = None
    if scheme != "not_eligible":
        eligible_loan_amount = round(min(estimated_cost * FINANCING_SHARE, info["max_loan_amount"]))
        # Beneficiary contribution (10%) plus anything beyond the scheme cap.
        funding_gap = round(max(estimated_cost - eligible_loan_amount, 0))
        if scheme == "educational_loan" and estimated_cost * FINANCING_SHARE > info["max_loan_amount"]:
            warnings_out.append(
                "The Educational Loan Scheme finances up to Rs 40 lakh; the balance of the "
                "course cost must come from other sources (e.g. PM-Vidyalaxmi bank loan)."
                if lang == "en" else
                "शिक्षा ऋण योजना अधिकतम ₹40 लाख तक वित्त देती है; शेष पाठ्यक्रम लागत अन्य स्रोतों (जैसे PM-विद्यालक्ष्मी बैंक ऋण) से जुटानी होगी।"
            )

    return {
        "recommended_scheme": scheme,
        "official_name": info["official_name"],
        "interest_rate": info["interest_rate"],
        "rate_min": info["rate_min"],
        "rate_max": info["rate_max"],
        "default_rate": info["default_rate"],
        "max_limit": info["max_limit"],                 # PS boundary (project / course cost)
        "max_project_cost": info["max_project_cost"],
        "max_loan_amount": info["max_loan_amount"],
        "financing_share": FINANCING_SHARE if scheme != "not_eligible" else None,
        "eligible_loan_amount": eligible_loan_amount,
        "funding_gap": funding_gap,
        "moratorium": moratorium_display,
        "moratorium_months": info["moratorium_months"],
        "tenure_max_months": info["tenure_max_months"],
        "default_tenure_months": info["default_tenure_months"],
        "channel_partners": info["channel_partners"],
        "reasoning_code": reason_code,
        "reasoning": strings.get(reason_code, strings.get(scheme, "")),
        "confidence_score": round(float(confidence), 3),
        "decision_source": decision_source,
        "decision_explanation": DECISION_EXPLANATIONS[lang][decision_source],
        "class_probabilities": class_probabilities,
        "policy": {
            "income_ceiling": INCOME_CEILING,
            "micro_finance_max_project_cost": MICRO_FINANCE_MAX_PROJECT,
            "term_loan_max_project_cost": TERM_LOAN_MAX_PROJECT,
            "financing_share": FINANCING_SHARE,
        },
        "inputs": {
            "project_type": project_type,
            "estimated_cost": estimated_cost,
            "annual_income": annual_income,
            "education_status": education_status,
            "category": category,
            "gender": gender,
        },
        "warnings": warnings_out,
        "lang": lang,
    }


if __name__ == "__main__":
    examples = [
        dict(project_type="small_business", estimated_cost=120000, annual_income=350000, education_status="not_applicable"),
        dict(project_type="higher_education", estimated_cost=800000, annual_income=400000, education_status="pursuing"),
        dict(project_type="manufacturing", estimated_cost=3000000, annual_income=450000, education_status="not_applicable"),
        dict(project_type="trade", estimated_cost=200000, annual_income=700000, education_status="not_applicable"),
        dict(project_type="small_business", estimated_cost=100000, annual_income=500000, education_status="not_applicable"),
    ]
    for ex in examples:
        r = recommend_scheme(**ex)
        print(ex, "->", r["recommended_scheme"], r["confidence_score"], r["decision_source"], r["eligible_loan_amount"])

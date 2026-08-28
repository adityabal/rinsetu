"""
SIH26092 - Scheme knowledge base + category-aware matcher

`data/schemes.json` is a curated, source-linked catalogue of central (MoSJE /
MoTA / MSME / MoE / MoF) and Odisha schemes. `match_schemes()` scores the
catalogue against an applicant profile (verified category, gender, project,
cost, income, education status and the core scheme recommended by the ML
engine) and returns a ranked, explained shortlist. The chatbot and the
"Schemes for you" panel both read from here, so numbers shown anywhere in the
app trace back to one file with source URLs.
"""

from typing import Optional
import json
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
KB_PATH = os.path.join(BASE_DIR, "data", "schemes.json")

with open(KB_PATH, encoding="utf-8") as f:
    SCHEMES: list[dict] = json.load(f)
BY_ID: dict[str, dict] = {s["id"]: s for s in SCHEMES}

CORE_SCHEME_LABELS = {
    "en": {"micro_finance": "Micro Finance Scheme", "term_loan": "Term Loan Scheme",
           "educational_loan": "Educational Loan Scheme", "not_eligible": "Not eligible"},
    "hi": {"micro_finance": "माइक्रो फाइनेंस योजना", "term_loan": "टर्म लोन योजना",
           "educational_loan": "शिक्षा ऋण योजना", "not_eligible": "अपात्र"},
}

# Which national corporation "owns" concessional lending for each category.
CATEGORY_CORPORATION = {
    "SC": {"short": "NSFDC", "name": "National Scheduled Castes Finance & Development Corporation",
           "sca_odisha": "OSFDC (Odisha SC & ST Development Finance Co-operative Corporation)"},
    "ST": {"short": "NSTFDC", "name": "National Scheduled Tribes Finance & Development Corporation",
           "sca_odisha": "OSFDC (Odisha SC & ST Development Finance Co-operative Corporation)"},
    "OBC": {"short": "NBCFDC", "name": "National Backward Classes Finance & Development Corporation",
            "sca_odisha": "OBCFDCC (Odisha Backward Classes Finance & Development Co-operative Corporation)"},
    "GEN": {"short": "Banks / MUDRA / PMEGP", "name": "Bank-led schemes without a category condition",
            "sca_odisha": "Any bank branch, KVIC/DIC office or Common Service Centre"},
}

EDUCATION_PROJECTS = {"higher_education", "vocational_training"}


def fmt_inr(n) -> str:
    """Indian-style short currency: 125000 -> ₹1.25 lakh, 4500000 -> ₹45 lakh, 10000000 -> ₹1 crore."""
    if n is None:
        return "—"
    n = float(n)
    if n >= 1e7:
        v = n / 1e7
        return f"₹{v:g} crore"
    if n >= 1e5:
        v = n / 1e5
        return f"₹{v:.2f} lakh".replace(".00 lakh", " lakh").replace(".50 lakh", ".5 lakh")
    return f"₹{n:,.0f}"


def _category_ok(scheme: dict, category: Optional[str], gender: Optional[str]) -> tuple[bool, bool]:
    """Return (eligible_by_category, needs_category_confirmation)."""
    cats = scheme["categories"]
    if "ALL" in cats:
        return True, False
    if "WOMEN" in cats and (gender or "").upper().startswith("F"):
        return True, False
    if category and category in cats:
        return True, False
    if category is None and any(c in cats for c in ("SC", "ST", "OBC")):
        return True, True  # could apply, depends on a category we don't know yet
    return False, False


def match_schemes(profile: dict, lang: str = "en", limit: int = 8) -> dict:
    """
    profile keys (all optional): category, gender, project_type, estimated_cost,
    annual_income, education_status, recommended_scheme, state, is_shg, trade
    """
    lang = lang if lang in ("en", "hi") else "en"
    category = (profile.get("category") or None)
    if category:
        category = category.upper()
        if category not in ("SC", "ST", "OBC", "GEN"):
            category = None
    gender = profile.get("gender")
    project_type = profile.get("project_type") or ""
    cost = profile.get("estimated_cost")
    income = profile.get("annual_income")
    edu = profile.get("education_status") or "not_applicable"
    core = profile.get("recommended_scheme")
    state = profile.get("state") or "Odisha"
    is_shg = bool(profile.get("is_shg"))
    is_education = (core == "educational_loan") or edu in ("pursuing", "vocational") or project_type in EDUCATION_PROJECTS
    is_woman = (gender or "").upper().startswith("F")

    ranked, excluded, channels = [], [], []
    for s in SCHEMES:
        if s["kind"] == "channel_partner":
            if _category_ok(s, category, gender)[0] and (not s.get("state") or s["state"] == state):
                channels.append(_public(s, lang))
            continue

        ok, needs_cat = _category_ok(s, category, gender)
        if not ok:
            continue
        if s.get("women_only") and not is_woman:
            continue

        score, why = 0.0, []
        # Income ceiling is a hard filter when we know the income.
        if s.get("income_ceiling") and income is not None and income > s["income_ceiling"]:
            excluded.append({"id": s["id"], "name": s["name"] if lang == "en" else (s.get("name_hi") or s["name"]),
                             "reason": (f"Family income above the {fmt_inr(s['income_ceiling'])} ceiling"
                                        if lang == "en" else f"पारिवारिक आय {fmt_inr(s['income_ceiling'])} की सीमा से अधिक")})
            continue

        # Purpose fit.
        edu_kind = s["kind"] in ("education_loan", "scholarship") or "education" in s["tags"]
        if is_education:
            if edu_kind:
                score += 40; why.append("edu_match")
            elif s["kind"] in ("business_loan", "micro_credit", "subsidy", "guarantee") and "education" not in s["tags"]:
                score -= 25
        else:
            if edu_kind and s["kind"] in ("education_loan", "scholarship", "interest_subsidy") and "education" in s["tags"]:
                continue  # pure education products are noise for a business applicant
            if s["kind"] in ("business_loan", "micro_credit"):
                score += 25
            if s["kind"] == "subsidy":
                score += 18; why.append("subsidy")
            if s["kind"] == "training":
                score += 5

        # Core scheme relation (the ML recommendation).
        if core and s.get("core_scheme") == core:
            score += 30; why.append("core_match")
        elif core and s.get("core_scheme") and s["core_scheme"] != core and not is_education:
            score -= 5

        # Category precision: a scheme meant exactly for the applicant's category beats "ALL".
        if category and category in s["categories"]:
            score += 20; why.append("category_match")
        elif "ALL" in s["categories"]:
            score += 6
        if needs_cat:
            score -= 10; why.append("needs_category")
        if is_woman and ("women" in s["tags"] or s.get("women_only") or "WOMEN" in s["categories"]):
            score += 12; why.append("women")

        # Amount fit against the project cost.
        if cost and s.get("max_amount"):
            need = cost * 0.9
            if s["max_amount"] >= need:
                score += 15; why.append("amount_ok")
            elif s["max_amount"] >= need * 0.5:
                score += 4; why.append("amount_partial")
            else:
                score -= 12; why.append("amount_low")
        if cost and s["kind"] == "micro_credit" and cost > 500_000:
            score -= 15
        if cost and "large" in s["tags"] and cost < 1_000_000:
            score -= 20

        # Project-type affinity.
        if project_type in ("manufacturing", "services", "trade", "small_business", "agriculture") and project_type in s["tags"]:
            score += 6
        if profile.get("trade") and "artisan" in s["tags"]:
            score += 25; why.append("artisan")
        if is_shg and "shg" in s["tags"]:
            score += 15; why.append("shg")
        if s.get("state") == state:
            score += 8; why.append("state")
        if s.get("confidence") == "medium":
            score -= 2
        # The applicant's own nodal corporation is the primary route; its schemes lead.
        corp_short = CATEGORY_CORPORATION.get(category or "", {}).get("short")
        if corp_short and s.get("agency_short") == corp_short:
            score += 10; why.append("nodal")
        if s.get("status_uncertain"):
            score -= 18; why.append("status_uncertain")
        # Niche products only rank high when the profile actually calls for them.
        if "abroad" in s["tags"] and not profile.get("study_abroad"):
            score -= 20; why.append("abroad_only")
        if "artisan" in s["tags"] and not profile.get("trade"):
            score -= 15; why.append("artisan_only")
        if "vendor" in s["tags"] and project_type != "trade":
            score -= 15; why.append("vendor_only")
        if "shg" in s["tags"] and not is_shg and "women" not in why:
            score -= 8
        if s["kind"] == "guarantee":
            score -= 12; why.append("support_product")

        entry = _public(s, lang)
        entry["score"] = round(score, 1)
        entry["why"] = [_why_text(w, s, lang, category) for w in why]
        entry["needs_category_confirmation"] = needs_cat
        ranked.append(entry)

    ranked.sort(key=lambda e: e["score"], reverse=True)
    for i, e in enumerate(ranked):
        e["fit"] = "best" if i < 2 and e["score"] >= 60 else ("eligible" if e["score"] >= 35 else "consider")

    corp = CATEGORY_CORPORATION.get(category or "GEN")
    return {
        "profile": {
            "category": category, "gender": gender, "project_type": project_type, "estimated_cost": cost,
            "annual_income": income, "education_status": edu, "recommended_scheme": core, "state": state,
        },
        "corporation": corp,
        "schemes": ranked[:limit],
        "total_matched": len(ranked),
        "excluded": excluded,
        "channels": channels,
        "lang": lang,
    }


# Phrase-level Hindi for the short list fields (documents / apply_via). Unknown
# phrases pass through unchanged so nothing is ever dropped.
_PHRASES_HI = {
    "SC caste certificate": "SC जाति प्रमाणपत्र", "ST certificate": "ST प्रमाणपत्र", "OBC caste certificate": "OBC जाति प्रमाणपत्र",
    "OBC certificate": "OBC प्रमाणपत्र", "OBC certificates of members": "सदस्यों के OBC प्रमाणपत्र", "ST certificates of members": "सदस्यों के ST प्रमाणपत्र",
    "Caste certificate": "जाति प्रमाणपत्र", "Caste certificate (SC/ST)": "जाति प्रमाणपत्र (SC/ST)", "Caste certificate (e-District Odisha)": "जाति प्रमाणपत्र (e-District ओडिशा)",
    "Caste / special-category certificate for higher subsidy": "अधिक सब्सिडी हेतु जाति / विशेष-श्रेणी प्रमाणपत्र",
    "OBC / SEBC certificate": "OBC / SEBC प्रमाणपत्र", "SC certificates of promoters": "प्रवर्तकों के SC प्रमाणपत्र",
    "Income certificate": "आय प्रमाणपत्र", "Income proof": "आय प्रमाण", "Income proof (ITR/Form 16/income certificate)": "आय प्रमाण (ITR / फ़ॉर्म 16 / आय प्रमाणपत्र)",
    "Aadhaar / KYC": "आधार / KYC", "Aadhaar": "आधार", "KYC": "KYC", "Aadhaar (KYC)": "आधार (KYC)", "Identity / address proof": "पहचान / पता प्रमाण",
    "Project report": "परियोजना रिपोर्ट", "Project report & quotations": "परियोजना रिपोर्ट एवं कोटेशन", "Project report / quotations": "परियोजना रिपोर्ट / कोटेशन",
    "Simple activity plan": "सरल गतिविधि योजना", "Bank passbook": "बैंक पासबुक", "Bank account": "बैंक खाता", "Bank account details": "बैंक खाता विवरण",
    "Admission letter": "प्रवेश पत्र", "Admission letter & fee structure": "प्रवेश पत्र एवं शुल्क संरचना", "Admission proof": "प्रवेश प्रमाण",
    "Admission offer": "प्रवेश प्रस्ताव", "Mark sheets": "अंक-पत्र", "Fee structure": "शुल्क संरचना", "Passport (abroad)": "पासपोर्ट (विदेश)", "Passport": "पासपोर्ट",
    "Degree": "डिग्री", "Educational certificates": "शैक्षणिक प्रमाणपत्र", "Educational certificate": "शैक्षणिक प्रमाणपत्र",
    "Loan sanction": "ऋण स्वीकृति", "Loan account details": "ऋण खाता विवरण", "Bank sanction": "बैंक स्वीकृति",
    "SHG records": "SHG अभिलेख", "SHG registration / bank account": "SHG पंजीकरण / बैंक खाता", "Member KYC": "सदस्य KYC",
    "Mobile": "मोबाइल", "Mobile number": "मोबाइल नंबर", "Ration card": "राशन कार्ड", "Vending certificate / ID": "वेंडिंग प्रमाणपत्र / पहचान पत्र",
    "UDID / disability certificate": "UDID / दिव्यांगता प्रमाणपत्र", "Occupation certificate from competent authority": "सक्षम प्राधिकारी से व्यवसाय प्रमाणपत्र",
    "Minority certificate / declaration": "अल्पसंख्यक प्रमाणपत्र / घोषणा", "Rural-area certificate (if applicable)": "ग्रामीण क्षेत्र प्रमाणपत्र (यदि लागू)",
    "Incorporation documents": "निगमन दस्तावेज़", "As per bank education loan": "बैंक शिक्षा ऋण के अनुसार", "Income certificate (for subvention)": "आय प्रमाणपत्र (सब्सिडी हेतु)",
    "Business proof / Udyam registration": "व्यवसाय प्रमाण / उद्यम पंजीकरण", "Quotations / business plan": "कोटेशन / व्यवसाय योजना",
    # apply_via
    "OSFDC district office": "OSFDC ज़िला कार्यालय", "OSFDC district office (Odisha SCA)": "OSFDC ज़िला कार्यालय (ओडिशा SCA)",
    "OSFDC district office (SCA for NSTFDC in Odisha)": "OSFDC ज़िला कार्यालय (ओडिशा में NSTFDC की SCA)",
    "State Channelising Agency — OSFDC district office (Odisha)": "राज्य चैनलाइज़िंग एजेंसी — OSFDC ज़िला कार्यालय (ओडिशा)",
    "Public Sector Banks": "सार्वजनिक क्षेत्र के बैंक", "Regional Rural Banks": "क्षेत्रीय ग्रामीण बैंक", "Cooperative banks / societies": "सहकारी बैंक / समितियाँ",
    "PM-SURAJ portal": "PM-SURAJ पोर्टल", "PM-SURAJ portal (pmsuraj.dosje.gov.in)": "PM-SURAJ पोर्टल (pmsuraj.dosje.gov.in)",
    "Bank branch": "बैंक शाखा", "Any bank / RRB / SFB / NBFC / MFI branch": "कोई भी बैंक / RRB / SFB / NBFC / MFI शाखा",
    "Common Service Centre": "कॉमन सर्विस सेंटर", "Common Service Centre (Aadhaar biometric)": "कॉमन सर्विस सेंटर (आधार बायोमेट्रिक)",
    "State Channelising Agency": "राज्य चैनलाइज़िंग एजेंसी", "Through the lending bank": "ऋणदाता बैंक के माध्यम से",
    "Automatically through the lending bank": "ऋणदाता बैंक के माध्यम से स्वतः", "Banks / RRBs with NBCFDC agreement": "NBCFDC समझौते वाले बैंक / RRB",
    "Odisha Backward Classes Finance & Development Co-operative Corporation (OBCFDCC), Bhubaneswar": "ओडिशा पिछड़ा वर्ग वित्त एवं विकास सहकारी निगम (OBCFDCC), भुवनेश्वर",
    "OBCFDCC (Odisha SCA)": "OBCFDCC (ओडिशा SCA)", "Banks": "बैंक", "NBFC-MFIs": "NBFC-MFI", "Empanelled NBFC-MFIs (branch / field officer)": "सूचीबद्ध NBFC-MFI (शाखा / फील्ड अधिकारी)",
    "Public Sector Banks that are NSFDC channel partners": "NSFDC चैनल पार्टनर सार्वजनिक बैंक", "Banks under NSTFDC refinance": "NSTFDC पुनर्वित्त वाले बैंक",
    "Small Finance Banks": "स्मॉल फाइनेंस बैंक", "Cooperative banks / societies": "सहकारी बैंक / समितियाँ", "Bank / MFI": "बैंक / MFI",
    "Lead District Manager": "लीड ज़िला प्रबंधक", "KVIC / KVIB / DIC office": "KVIC / KVIB / DIC कार्यालय",
    "OSFDC district offices / District Welfare Officer": "OSFDC ज़िला कार्यालय / ज़िला कल्याण अधिकारी",
    "OBCFDCC head office (Bhubaneswar) / district offices": "OBCFDCC मुख्यालय (भुवनेश्वर) / ज़िला कार्यालय", "PM-SURAJ portal (select OBCFDCC)": "PM-SURAJ पोर्टल (OBCFDCC चुनें)",
    "Bank branch via SHG credit linkage": "SHG क्रेडिट लिंकेज के माध्यम से बैंक शाखा", "Mission Shakti BLIS portal": "मिशन शक्ति BLIS पोर्टल",
    "NSFDC training partners": "NSFDC प्रशिक्षण भागीदार", "Partner PSBs / RRBs": "भागीदार PSB / RRB",
    "Through the lending bank (Canara Bank ACSIS portal)": "ऋणदाता बैंक के माध्यम से (केनरा बैंक ACSIS पोर्टल)",
    "Through the lending bank (ifcicegssc.in)": "ऋणदाता बैंक के माध्यम से (ifcicegssc.in)", "Lending bank with VISVAS agreement": "VISVAS समझौते वाला ऋणदाता बैंक",
    "PM-Vidyalaxmi / Vidya Lakshmi portal (vidyalakshmi.co.in)": "PM-विद्यालक्ष्मी / विद्या लक्ष्मी पोर्टल (vidyalakshmi.co.in)", "Vidya Lakshmi portal": "विद्या लक्ष्मी पोर्टल",
}


def _loc_list(items: list, lang: str) -> list:
    if lang != "hi":
        return list(items or [])
    return [_PHRASES_HI.get(i, i) for i in (items or [])]


def _loc(s: dict, key: str, lang: str):
    """Localised note field: prefers `<key>_hi` in Hindi mode, falls back to English."""
    if lang == "hi" and s.get(f"{key}_hi"):
        return s[f"{key}_hi"]
    return s.get(key)


def _public(s: dict, lang: str) -> dict:
    return {
        "id": s["id"],
        "name": s["name"] if lang == "en" or not s.get("name_hi") else s["name_hi"],
        "name_en": s["name"],
        "short": s["short"],
        "agency": s["agency"],
        "agency_short": s["agency_short"],
        "ministry": s["ministry"],
        "categories": s["categories"],
        "women_only": s.get("women_only", False),
        "kind": s["kind"],
        "purpose": s["purpose"] if lang == "en" or not s.get("purpose_hi") else s["purpose_hi"],
        "max_amount": s.get("max_amount"),
        "max_amount_display": fmt_inr(s["max_amount"]) if s.get("max_amount") else None,
        "amount_note": _loc(s, "amount_note", lang),
        "rate_note": _loc(s, "rate_note", lang),
        "rate_min": s.get("rate_min"),
        "rate_max": s.get("rate_max"),
        "tenure_note": _loc(s, "tenure_note", lang),
        "moratorium_note": _loc(s, "moratorium_note", lang),
        "income_ceiling": s.get("income_ceiling"),
        "income_note": _loc(s, "income_note", lang),
        "share_note": s.get("share_note"),
        "apply_via": _loc_list(s.get("apply_via", []), lang),
        "eligibility": s.get("eligibility", []),
        "documents": _loc_list(s.get("documents", []), lang),
        "tags": s.get("tags", []),
        "core_scheme": s.get("core_scheme"),
        "state": s.get("state"),
        "source_url": s.get("source_url"),
        "confidence": s.get("confidence", "high"),
    }


def _why_text(code: str, s: dict, lang: str, category: Optional[str]) -> str:
    en = {
        "edu_match": "Designed for education / course financing",
        "subsidy": "Adds a capital subsidy on top of your loan",
        "core_match": "Same scheme family as your recommendation",
        "category_match": f"Meant specifically for {category} applicants",
        "needs_category": "Depends on your caste category — verify it to confirm",
        "women": "Extra benefit for women applicants",
        "amount_ok": "Covers your project size",
        "amount_partial": "Covers part of your project size",
        "amount_low": "Limit is well below your project cost",
        "artisan": "Matches your traditional trade",
        "shg": "Works through Self-Help Groups",
        "state": "Odisha-specific channel",
        "abroad_only": "Only for studies abroad",
        "artisan_only": "Only for the 18 notified artisan trades",
        "vendor_only": "Only for registered street vendors",
        "support_product": "A guarantee that backs a bank loan, not a loan by itself",
        "nodal": "Run by the nodal corporation for your category",
        "status_uncertain": "Scheme status under revision — confirm with the bank",
    }
    hi = {
        "edu_match": "शिक्षा / पाठ्यक्रम वित्तपोषण के लिए बनी",
        "subsidy": "आपके ऋण के ऊपर पूँजी सब्सिडी जोड़ती है",
        "core_match": "आपकी अनुशंसित योजना के समान परिवार",
        "category_match": f"विशेष रूप से {category} आवेदकों के लिए",
        "needs_category": "आपकी जाति श्रेणी पर निर्भर — पुष्टि के लिए सत्यापित करें",
        "women": "महिला आवेदकों के लिए अतिरिक्त लाभ",
        "amount_ok": "आपकी परियोजना के आकार को कवर करती है",
        "amount_partial": "आपकी परियोजना के आकार का कुछ हिस्सा कवर करती है",
        "amount_low": "सीमा आपकी परियोजना लागत से काफी कम",
        "artisan": "आपके पारंपरिक व्यवसाय से मेल",
        "shg": "स्वयं सहायता समूहों के माध्यम से",
        "state": "ओडिशा-विशिष्ट चैनल",
        "abroad_only": "केवल विदेश में अध्ययन के लिए",
        "artisan_only": "केवल 18 अधिसूचित कारीगर व्यवसायों के लिए",
        "vendor_only": "केवल पंजीकृत रेहड़ी-पटरी विक्रेताओं के लिए",
        "support_product": "बैंक ऋण का समर्थन करने वाली गारंटी, स्वयं ऋण नहीं",
        "nodal": "आपकी श्रेणी के नोडल निगम द्वारा संचालित",
        "status_uncertain": "योजना की स्थिति संशोधनाधीन — बैंक से पुष्टि करें",
    }
    return (hi if lang == "hi" else en).get(code, code)


def find_scheme(query: str) -> Optional[dict]:
    """Loose lookup by id, alias or name fragment."""
    q = (query or "").lower().strip()
    if not q:
        return None
    if q in BY_ID:
        return BY_ID[q]
    for s in SCHEMES:
        if q in [a.lower() for a in s.get("aliases", [])]:
            return s
    for s in SCHEMES:
        if q in s["name"].lower() or q in s["short"].lower():
            return s
    return None


def schemes_mentioned(text: str) -> list[dict]:
    """All schemes whose alias / short name appears in free text (longest aliases first)."""
    t = (text or "").lower()
    hits, seen = [], set()
    for s in SCHEMES:
        names = ([s["short"].lower()] + [a.lower() for a in s.get("aliases", [])]
                 + [a.lower() for a in s.get("aliases_hi", [])])
        for n in sorted(names, key=len, reverse=True):
            if len(n) >= 3 and n in t and s["id"] not in seen:
                hits.append(s); seen.add(s["id"]); break
    return hits


def list_schemes(category: Optional[str] = None, lang: str = "en") -> list[dict]:
    out = []
    for s in SCHEMES:
        if category and category != "ALL":
            ok, _ = _category_ok(s, category.upper(), None)
            if not ok and not ("WOMEN" in s["categories"]):
                continue
        out.append(_public(s, lang))
    return out


if __name__ == "__main__":
    r = match_schemes({"category": "SC", "gender": "F", "project_type": "small_business", "estimated_cost": 120000,
                       "annual_income": 300000, "education_status": "not_applicable", "recommended_scheme": "micro_finance"})
    for s in r["schemes"]:
        print(s["score"], s["fit"], s["short"], "|", "; ".join(s["why"]))
    print("excluded:", r["excluded"])

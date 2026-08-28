"""
SIH26092 - "RinSetu Sahayak" scheme assistant (hybrid)

Rule + knowledge-base engine that always works offline, with an optional LLM
upgrade (Anthropic or Gemini) that is *grounded* in the same knowledge base:
the model only sees facts we pass it (profile, recommendation, matched
schemes) and is told to say so when something is outside them. If the LLM
call fails for any reason (no key, no network, quota), the rule engine
answers instead, so the demo never shows an empty chat bubble.

POST /chat { message, lang?, profile?, history? }
  -> { reply, engine, intents[], schemes[], suggestions[] }
"""

from typing import Optional
import json
import os
import re
import urllib.error
import urllib.request

from schemes_kb import (CATEGORY_CORPORATION, CORE_SCHEME_LABELS, fmt_inr, find_scheme, match_schemes,
                        schemes_mentioned)
from inference import SCHEME_INFO

ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "").strip()
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
LLM_MODEL = os.environ.get("LLM_MODEL", "").strip()
LLM_TIMEOUT = float(os.environ.get("LLM_TIMEOUT_SECONDS", "20"))

# --------------------------------------------------------------------------
# Intent detection (English + Hindi + Hinglish keywords)
# --------------------------------------------------------------------------
INTENTS = {
    "greeting": ["hello", "hi ", "hii", "hey", "namaste", "namaskar", "नमस्ते", "नमस्कार", "good morning", "good evening"],
    "thanks": ["thank", "thanks", "dhanyavad", "shukriya", "धन्यवाद", "शुक्रिया"],
    "why_recommended": ["why", "kyu", "kyon", "क्यों", "reason", "recommended", "recommend", "अनुशंसा", "सिफारिश", "explain", "confidence"],
    "eligibility": ["eligib", "qualify", "criteria", "पात्र", "पात्रता", "yogya", "can i get", "am i", "kya main"],
    "interest": ["interest", "rate", "byaj", "ब्याज", "दर", "%"],
    "emi": ["emi", "instal", "installment", "kisht", "किश्त", "किस्त", "monthly", "मासिक", "repay"],
    "moratorium": ["moratorium", "grace", "मोरेटोरियम", "holiday", "chhoot", "छूट"],
    "tenure": ["tenure", "duration", "how long", "years", "साल", "वर्ष", "अवधि", "avadhi"],
    "amount": ["how much", "maximum", "max ", "limit", "kitna", "कितना", "कितनी", "amount", "राशि", "loan amount"],
    "documents": ["document", "paper", "certificate", "kagaz", "दस्तावेज", "दस्तावेज़", "कागज", "proof", "kyc"],
    "apply": ["apply", "application", "process", "procedure", "how to", "how do", "aavedan", "आवेदन", "kaise", "कैसे", "steps", "portal", "suraj"],
    "partner": ["partner", "bank", "branch", "office", "sca", "osfdc", "nearest", "near me", "where", "kahan", "कहाँ", "कहां", "बैंक", "पास"],
    "other_schemes": ["other scheme", "alternative", "options", "which scheme", "best scheme", "schemes for me", "what schemes", "suggest", "better", "अन्य", "दूसरी", "बेहतर", "विकल्प", "कौन सी योजना", "योजनाएं", "योजनाएँ", "all schemes", "list"],
    "women": ["women", "woman", "female", "mahila", "महिला", "ladies", "lady"],
    "education": ["education", "study", "studies", "college", "course", "student", "degree", "पढ़ाई", "शिक्षा", "छात्र", "padhai", "school", "university", "abroad", "videsh", "विदेश"],
    "subsidy": ["subsidy", "सब्सिडी", "grant", "anudan", "अनुदान", "free money"],
    "income": ["income", "salary", "aay", "आय", "earning", "kamai", "कमाई"],
    "category": ["caste", "category", "jati", "जाति", "वर्ग", "sc ", "st ", "obc", "general", "reserved", "digilocker", "aadhaar", "aadhar", "आधार"],
    "compare": ["compare", "difference", "vs", "versus", "better than", "अंतर", "तुलना", "फर्क"],
    "business_types": ["shop", "dukaan", "दुकान", "dairy", "goat", "poultry", "tailor", "auto", "rickshaw", "vehicle", "machine", "unit", "factory", "manufactur", "kirana", "vending", "vendor"],
    "not_eligible": ["not eligible", "rejected", "अपात्र", "why not", "denied"],
    "npa": ["npa", "overdue", "excluded", "blacklist", "बकाया", "why excluded", "not eligible for disbursement"],
    "human": ["helpline", "contact", "phone", "call", "talk to", "officer", "हेल्पलाइन", "संपर्क"],
    "agency": ["nsfdc", "nbcfdc", "nstfdc", "nskfdc", "nmdfc", "ndfdc", "osfdc", "obcfdcc", "corporation", "channel finance", "channelising", "निगम"],
}

AGENCY_INFO = {
    "nsfdc": {"en": "NSFDC (National Scheduled Castes Finance & Development Corporation) is the MoSJE corporation that funds concessional loans for Scheduled Caste applicants with family income up to ₹5 lakh. It never lends directly — funds flow through channel partners: State Channelising Agencies (Odisha: OSFDC), public sector banks, RRBs and NBFC-MFIs. Core products: Micro Finance (₹1.25 lakh, 6.5%), Term Loan / Suvidha-Utkarsh (₹45 lakh, 8–9%), Educational Loan (₹40 lakh, 6.5%).",
              "hi": "NSFDC (राष्ट्रीय अनुसूचित जाति वित्त एवं विकास निगम) सामाजिक न्याय मंत्रालय का निगम है जो ₹5 लाख तक पारिवारिक आय वाले अनुसूचित जाति के आवेदकों को रियायती ऋण देता है। यह सीधे ऋण नहीं देता — धन चैनल पार्टनरों के माध्यम से जाता है: राज्य चैनलाइज़िंग एजेंसियाँ (ओडिशा: OSFDC), सार्वजनिक बैंक, RRB और NBFC-MFI। मुख्य उत्पाद: माइक्रो फाइनेंस (₹1.25 लाख, 6.5%), टर्म लोन (₹45 लाख, 8–9%), शिक्षा ऋण (₹40 लाख, 6.5%)।"},
    "nbcfdc": {"en": "NBCFDC (National Backward Classes Finance & Development Corporation) funds loans for OBC applicants (family income up to ₹5 lakh): Individual Loan up to ₹25 lakh at 7–8%, Group/SHG loans ₹1.25 lakh per member, and education loans up to ₹25 lakh. In Odisha its channel partner is OBCFDCC, Bhubaneswar.",
               "hi": "NBCFDC (राष्ट्रीय पिछड़ा वर्ग वित्त एवं विकास निगम) OBC आवेदकों (₹5 लाख तक पारिवारिक आय) को ऋण देता है: व्यक्तिगत ऋण ₹25 लाख तक 7–8% पर, समूह/SHG ऋण ₹1.25 लाख प्रति सदस्य, और ₹25 लाख तक शिक्षा ऋण। ओडिशा में इसका चैनल पार्टनर OBCFDCC, भुवनेश्वर है।"},
    "nstfdc": {"en": "NSTFDC (National Scheduled Tribes Finance & Development Corporation, Ministry of Tribal Affairs) funds loans for ST applicants with family income up to ₹3 lakh: Term Loan for projects up to ₹50 lakh at 6–10%, Adivasi Mahila Sashaktikaran Yojana (₹1.8 lakh at 4% for women), SHG micro credit and the ASRY education loan (₹10 lakh at 6%). Odisha channel partner: OSFDC.",
               "hi": "NSTFDC (राष्ट्रीय अनुसूचित जनजाति वित्त एवं विकास निगम, जनजातीय कार्य मंत्रालय) ₹3 लाख तक पारिवारिक आय वाले ST आवेदकों को ऋण देता है: ₹50 लाख तक की परियोजनाओं के लिए 6–10% पर टर्म लोन, आदिवासी महिला सशक्तिकरण योजना (महिलाओं के लिए 4% पर ₹1.8 लाख), SHG सूक्ष्म ऋण और ASRY शिक्षा ऋण (6% पर ₹10 लाख)। ओडिशा चैनल पार्टनर: OSFDC।"},
    "osfdc": {"en": "OSFDC (Odisha SC & ST Development Finance Co-operative Corporation, Bhubaneswar) is the State Channelising Agency for NSFDC, NSTFDC and NSKFDC in Odisha. Applications go to its district offices (or via the District Welfare Officer); it appraises the project and channels the national corporation's funds.",
              "hi": "OSFDC (ओडिशा SC & ST विकास वित्त सहकारी निगम, भुवनेश्वर) ओडिशा में NSFDC, NSTFDC और NSKFDC की राज्य चैनलाइज़िंग एजेंसी है। आवेदन इसके ज़िला कार्यालयों (या ज़िला कल्याण अधिकारी) को जाते हैं; यह परियोजना का मूल्यांकन कर राष्ट्रीय निगम का धन पहुँचाती है।"},
    "obcfdcc": {"en": "OBCFDCC (Odisha Backward Classes Finance & Development Co-operative Corporation, Unit-5, Bhubaneswar) is the State Channelising Agency for NBCFDC (and NMDFC) loans to SEBC/OBC and minority applicants in Odisha.",
                "hi": "OBCFDCC (ओडिशा पिछड़ा वर्ग वित्त एवं विकास सहकारी निगम, यूनिट-5, भुवनेश्वर) ओडिशा में SEBC/OBC और अल्पसंख्यक आवेदकों के लिए NBCFDC (और NMDFC) ऋणों की राज्य चैनलाइज़िंग एजेंसी है।"},
    "channel": {"en": "The Channel Finance System: national corporations (NSFDC / NBCFDC / NSTFDC) do not lend directly. Over 100 channel partners — State Channelising Agencies, public sector banks, Regional Rural Banks and NBFC-MFIs — receive funds at 2.5–5% and lend to beneficiaries at concessional rates. RinSetu ranks these partners by fund health so your application is not routed to one with high NPAs or overdues.",
                "hi": "चैनल फाइनेंस प्रणाली: राष्ट्रीय निगम (NSFDC / NBCFDC / NSTFDC) सीधे ऋण नहीं देते। 100 से अधिक चैनल पार्टनर — राज्य चैनलाइज़िंग एजेंसियाँ, सार्वजनिक बैंक, क्षेत्रीय ग्रामीण बैंक और NBFC-MFI — 2.5–5% पर धन प्राप्त कर लाभार्थियों को रियायती दरों पर ऋण देते हैं। RinSetu इन पार्टनरों को फंड-स्वास्थ्य के आधार पर रैंक करता है ताकि आपका आवेदन उच्च NPA / बकाया वाले पार्टनर को न जाए।"},
}

SUGGESTIONS = {
    "en": {
        "default": ["Why was this scheme recommended?", "Which other schemes can I get?", "What documents do I need?", "How do I apply?"],
        "after_recommendation": ["What is the interest rate?", "What does moratorium mean?", "Where is my nearest channel partner?", "Show schemes for my category"],
        "women": ["Are there schemes for women?"],
        "education": ["Can I get an education loan?"],
        "subsidy": ["Is there any subsidy for me?"],
        "compare": ["Compare Micro Finance and Term Loan"],
    },
    "hi": {
        "default": ["यह योजना क्यों सुझाई गई?", "मुझे और कौन सी योजनाएँ मिल सकती हैं?", "कौन से दस्तावेज़ चाहिए?", "आवेदन कैसे करें?"],
        "after_recommendation": ["ब्याज दर क्या है?", "मोरेटोरियम का मतलब क्या है?", "मेरा निकटतम चैनल पार्टनर कहाँ है?", "मेरी श्रेणी की योजनाएँ दिखाएँ"],
        "women": ["क्या महिलाओं के लिए योजनाएँ हैं?"],
        "education": ["क्या मुझे शिक्षा ऋण मिल सकता है?"],
        "subsidy": ["क्या मेरे लिए कोई सब्सिडी है?"],
        "compare": ["माइक्रो फाइनेंस और टर्म लोन की तुलना करें"],
    },
}


def _key_matches(key: str, text: str) -> bool:
    k = key.strip()
    if not k:
        return False
    if re.fullmatch(r"[a-z%]+", k) and len(k) <= 4:
        # Short ASCII tokens (sc, st, obc, emi, vs, max, hi) must be whole words,
        # otherwise "interest" would trigger "st" and "this" would trigger "hi".
        return re.search(rf"(?<![a-z]){re.escape(k)}(?![a-z])", text) is not None
    return k in text


def detect_intents(text: str) -> list[str]:
    t = " " + (text or "").lower().strip() + " "
    found = []
    for intent, keys in INTENTS.items():
        if any(_key_matches(k, t) for k in keys):
            found.append(intent)
    return found


def _short(text: Optional[str], n: int = 90) -> str:
    text = (text or "").strip()
    if len(text) <= n:
        return text
    cut = text[:n].rsplit(" ", 1)[0]
    return cut.rstrip(",;:-— ") + "…"


def _core_label(core: Optional[str], lang: str) -> str:
    return CORE_SCHEME_LABELS[lang].get(core or "", core or ("your scheme" if lang == "en" else "आपकी योजना"))


def _bullet(lines: list[str]) -> str:
    return "\n".join(f"• {l}" for l in lines if l)


def _scheme_card_text(s: dict, lang: str) -> str:
    """Short, factual summary of one KB scheme (public dict form)."""
    if lang == "hi":
        parts = [f"**{s['name']}** ({s['agency_short']})", s["purpose"]]
        if s.get("max_amount_display"):
            parts.append(f"अधिकतम राशि: {s['max_amount_display']} — {s.get('amount_note') or ''}".strip(" —"))
        if s.get("rate_note"):
            parts.append(f"ब्याज: {s['rate_note']}")
        if s.get("moratorium_note"):
            parts.append(f"मोरेटोरियम: {s['moratorium_note']}")
        if s.get("income_note"):
            parts.append(f"आय सीमा: {s['income_note']}")
        if s.get("apply_via"):
            parts.append("आवेदन: " + "; ".join(s["apply_via"][:3]))
    else:
        parts = [f"**{s['name']}** ({s['agency_short']})", s["purpose"]]
        if s.get("max_amount_display"):
            parts.append(f"Maximum: {s['max_amount_display']} — {s.get('amount_note') or ''}".strip(" —"))
        if s.get("rate_note"):
            parts.append(f"Interest: {s['rate_note']}")
        if s.get("moratorium_note"):
            parts.append(f"Moratorium: {s['moratorium_note']}")
        if s.get("income_note"):
            parts.append(f"Income limit: {s['income_note']}")
        if s.get("apply_via"):
            parts.append("Apply via: " + "; ".join(s["apply_via"][:3]))
    return "\n".join(parts)


# --------------------------------------------------------------------------
# Rule engine
# --------------------------------------------------------------------------
def _pct(conf: float) -> str:
    """Confidence formatted exactly as the UI shows it (one decimal)."""
    return f"{conf * 100:.1f}%"


def rule_reply(message: str, profile: dict, lang: str) -> dict:
    lang = lang if lang in ("en", "hi") else "en"
    intents = detect_intents(message)
    core = profile.get("recommended_scheme")
    rec = profile.get("recommendation") or {}
    category = (profile.get("category") or "").upper() or None
    gender = profile.get("gender")
    is_woman = (gender or "").upper().startswith("F")
    name = profile.get("name")
    cost = profile.get("estimated_cost")
    income = profile.get("annual_income")
    info = SCHEME_INFO.get(core or "", SCHEME_INFO["not_eligible"])
    core_label = _core_label(core, lang)
    corp = CATEGORY_CORPORATION.get(category or "GEN")
    matches = match_schemes(profile, lang=lang, limit=6)
    top = matches["schemes"]
    H = lang == "hi"

    mentioned = schemes_mentioned(message)
    scheme_ids: list[str] = []
    replies: list[str] = []
    suggestions: list[str] = []

    # 1) Specific scheme lookups always win.
    if mentioned and ("compare" in intents and len(mentioned) >= 2):
        a, b = mentioned[0], mentioned[1]
        pa = next((s for s in top if s["id"] == a["id"]), None) or _kb_public(a, lang)
        pb = next((s for s in top if s["id"] == b["id"]), None) or _kb_public(b, lang)
        replies.append(("तुलना:\n\n" if H else "Comparison:\n\n") + _scheme_card_text(pa, lang) + "\n\n" + _scheme_card_text(pb, lang))
        scheme_ids += [a["id"], b["id"]]
    elif mentioned and not {"other_schemes"} & set(intents):
        for s in mentioned[:2]:
            ps = next((x for x in top if x["id"] == s["id"]), None) or _kb_public(s, lang)
            replies.append(_scheme_card_text(ps, lang))
            scheme_ids.append(s["id"])
            elig = ps.get("eligibility") or []
            if elig:
                replies.append((("पात्रता: " if H else "Eligibility: ") + "; ".join(elig[:3])))
    elif "compare" in intents and core in ("micro_finance", "term_loan", "educational_loan"):
        replies.append(_compare_core(lang))

    # 1b) Corporations / channel-finance explainer.
    if "agency" in intents and not replies:
        low = message.lower()
        keys = [k for k in ("osfdc", "obcfdcc", "nsfdc", "nbcfdc", "nstfdc") if k in low] or ["channel"]
        for k in keys[:2]:
            replies.append(AGENCY_INFO[k][lang])

    # 2) Recommendation explanations.
    if not replies and ("why_recommended" in intents or "not_eligible" in intents):
        if core and core != "not_eligible":
            conf = rec.get("confidence_score")
            src = rec.get("decision_source", "model")
            reason = rec.get("reasoning") or ""
            if H:
                txt = f"आपके लिए **{core_label}** सुझाई गई है। {reason}"
                if src == "model" and conf is not None:
                    txt += f"\n\nयह निर्णय हमारे RandomForest मॉडल ने {_pct(conf)} विश्वास के साथ लिया — इनपुट: परियोजना प्रकार, लागत {fmt_inr(cost)}, आय {fmt_inr(income)}, शिक्षा स्थिति। PS की कठोर सीमाएँ (₹5 लाख आय, ₹1.40 लाख / ₹50 लाख परियोजना लागत) मॉडल से पहले नियम के रूप में लागू होती हैं।"
                else:
                    txt += "\n\nयह निर्णय योजना दिशानिर्देशों के एक निश्चित नियम से आया है, मॉडल के अनुमान से नहीं।"
            else:
                txt = f"You were matched to the **{core_label}**. {reason}"
                if src == "model" and conf is not None:
                    txt += f"\n\nThe RandomForest recommender chose it with {_pct(conf)} confidence from your inputs — project type, cost {fmt_inr(cost)}, family income {fmt_inr(income)} and education status. The hard limits from the guidelines (₹5 lakh income, ₹1.40 lakh / ₹50 lakh project cost) are applied as fixed rules **before** the model runs."
                else:
                    txt += "\n\nThis outcome comes from a fixed policy rule in the scheme guidelines, not from a model prediction."
            replies.append(txt)
        else:
            reason = rec.get("reasoning") or (
                "आय या परियोजना लागत रियायती योजनाओं की सीमा से बाहर है।" if H else
                "Your income or project cost falls outside the concessional scheme limits.")
            alt = [s for s in top if "no_income_cap" in s["tags"]][:3]
            txt = ("आप वर्तमान में रियायती NSFDC योजनाओं के लिए पात्र नहीं हैं। " if H else
                   "You are not currently eligible for the concessional NSFDC schemes. ") + reason
            if alt:
                txt += ("\n\nबिना आय-सीमा वाले विकल्प:\n" if H else "\n\nOptions without an income ceiling:\n") + _bullet(
                    [f"{s['short']} — {s['max_amount_display'] or ''}" for s in alt])
                scheme_ids += [s["id"] for s in alt]
            replies.append(txt)

    # 3) Facts about the recommended core scheme.
    if not replies and core and core != "not_eligible":
        facts = []
        if "interest" in intents:
            facts.append((f"**ब्याज दर:** {info['interest_rate']} प्रति वर्ष (लाभार्थी के लिए)। कैलकुलेटर डिफ़ॉल्ट रूप से {info['default_rate']}% लेता है; आप इसे बदल सकते हैं।" if H else
                          f"**Interest rate:** {info['interest_rate']} per annum for the beneficiary. The calculator defaults to {info['default_rate']}%; you can change it."))
        if "amount" in intents:
            ela = rec.get("eligible_loan_amount")
            facts.append((f"**अधिकतम ऋण:** {fmt_inr(info['max_loan_amount'])} (परियोजना लागत का 90% तक)। आपकी लागत {fmt_inr(cost)} पर पात्र ऋण लगभग {fmt_inr(ela)} है; शेष 10% आपका अंशदान है।" if H else
                          f"**Maximum loan:** {fmt_inr(info['max_loan_amount'])} (up to 90% of project cost). For your cost of {fmt_inr(cost)} the eligible loan is about {fmt_inr(ela)}; the remaining 10% is your own contribution.") if ela else
                         (f"**अधिकतम ऋण:** {fmt_inr(info['max_loan_amount'])} (परियोजना लागत का 90% तक)।" if H else
                          f"**Maximum loan:** {fmt_inr(info['max_loan_amount'])} (up to 90% of project cost)."))
        if "moratorium" in intents:
            facts.append((f"**मोरेटोरियम:** {info['moratorium']}। इस अवधि में कोई EMI नहीं देनी होती, लेकिन साधारण ब्याज जुड़ता है और पुनर्भुगतान शुरू होने पर मूलधन में जोड़ दिया जाता है।" if H else
                          f"**Moratorium:** {info['moratorium']}. No EMI is due during this period, but simple interest accrues and is added to the principal when repayment starts."))
        if "tenure" in intents:
            facts.append((f"**अवधि:** अधिकतम {info['tenure_max_months']} महीने ({info['tenure_max_months']//12} वर्ष) मोरेटोरियम के बाद।" if H else
                          f"**Tenure:** up to {info['tenure_max_months']} months ({info['tenure_max_months']//12} years) after the moratorium."))
        if "emi" in intents:
            emi = profile.get("emi") or {}
            if emi.get("monthly_emi"):
                facts.append((f"**आपकी EMI:** ₹{emi['monthly_emi']:,.0f} प्रति माह, {emi.get('tenure_months')} महीनों के लिए {emi.get('annual_rate_percent')}% पर; कुल ब्याज ₹{emi.get('total_interest', 0):,.0f}।" if H else
                              f"**Your EMI:** ₹{emi['monthly_emi']:,.0f} per month for {emi.get('tenure_months')} months at {emi.get('annual_rate_percent')}%; total interest ₹{emi.get('total_interest', 0):,.0f}."))
            else:
                facts.append(("EMI = P × r × (1+r)ⁿ / ((1+r)ⁿ − 1), जहाँ r मासिक दर और n EMI महीनों की संख्या है। ऋण चरण में राशि/अवधि बदलकर लाइव EMI देखें।" if H else
                              "EMI = P × r × (1+r)ⁿ / ((1+r)ⁿ − 1), where r is the monthly rate and n the number of EMI months. Use the Loan step to see a live EMI as you change amount and tenure."))
        if facts:
            replies.extend(facts)

    # 4) Documents / apply / partner — category-aware.
    if "documents" in intents:
        docs = (top[0]["documents"] if top else []) or ["Caste certificate", "Income certificate", "Aadhaar", "Project report"]
        replies.append((("आम तौर पर आवश्यक दस्तावेज़:\n" if H else "Documents you will typically need:\n") + _bullet(docs) +
                        ("\n\nजाति प्रमाणपत्र ओडिशा e-District (edistrict.odisha.gov.in) से DigiLocker में मिलता है — जो हमने आपके Aadhaar-सत्यापित खाते से जोड़ा है।" if H else
                         "\n\nThe caste certificate is issued via Odisha e-District (edistrict.odisha.gov.in) and can be pulled into DigiLocker — which is what we linked to your Aadhaar-verified account.")))
    if "apply" in intents:
        via = (top[0]["apply_via"] if top else []) or ["Nearest State Channelising Agency office", "PM-SURAJ portal"]
        steps_en = [
            "Complete this assessment and download the report (it lists your scheme, EMI and partner).",
            f"Go to the recommended channel partner — {corp['sca_odisha']} — or apply online on the PM-SURAJ portal (pmsuraj.dosje.gov.in).",
            "Submit the documents listed in the report; the partner appraises the project and sanctions the loan.",
            "Funds are released by the national corporation through the partner — you never pay NSFDC / NBCFDC directly.",
        ]
        steps_hi = [
            "यह मूल्यांकन पूरा करें और रिपोर्ट डाउनलोड करें (इसमें आपकी योजना, EMI और पार्टनर सूचीबद्ध हैं)।",
            f"अनुशंसित चैनल पार्टनर — {corp['sca_odisha']} — के पास जाएँ या PM-SURAJ पोर्टल (pmsuraj.dosje.gov.in) पर ऑनलाइन आवेदन करें।",
            "रिपोर्ट में सूचीबद्ध दस्तावेज़ जमा करें; पार्टनर परियोजना का मूल्यांकन कर ऋण स्वीकृत करता है।",
            "धनराशि राष्ट्रीय निगम द्वारा पार्टनर के माध्यम से जारी होती है — आप NSFDC / NBCFDC को सीधे भुगतान नहीं करते।",
        ]
        replies.append((("आवेदन कैसे करें:\n" if H else "How to apply:\n") + "\n".join(f"{i}. {s}" for i, s in enumerate(steps_hi if H else steps_en, 1)) +
                        ("\n\nचैनल: " if H else "\n\nChannels: ") + "; ".join(via[:3])))
    if "partner" in intents and "apply" not in intents:
        replies.append((f"आपकी श्रेणी ({category or 'सामान्य'}) के लिए ऋण {corp['short']} द्वारा {corp['sca_odisha']} के माध्यम से दिया जाता है। 'पार्टनर' चरण आपके स्थान से हैवरसाइन दूरी निकालकर निकटतम SCA / बैंक / NBFC-MFI को रैंक करता है — फंड-स्वास्थ्य पहले, दूरी बाद में — और उच्च NPA / बकाया वाले पार्टनरों को नए वितरण से बाहर रखता है।" if H else
                        f"For your category ({category or 'General'}) loans are routed by {corp['short']} through {corp['sca_odisha']}. The Partners step computes haversine distance from your location and ranks the nearest SCA / bank / NBFC-MFI — fund health first, distance second — and excludes partners with high NPAs or overdues from fresh disbursement."))
    if "npa" in intents:
        replies.append(("उच्च NPA (गैर-निष्पादित परिसंपत्ति) या बकाया वाले पार्टनर सूची में दिखते हैं लेकिन 'वितरण के लिए अपात्र' चिह्नित होते हैं, ताकि आवेदन ऐसी जगह न भेजे जाएँ जहाँ फंड अटका हो। स्वस्थ पार्टनर हमेशा पहले रैंक होते हैं।" if H else
                        "Partners with high NPA (non-performing assets) or overdue repayments still appear in the list but are flagged 'not eligible for disbursement', so applications are not routed where funds are stuck. Healthy partners always rank first."))

    # 5) Category / other schemes / women / education / subsidy.
    if "category" in intents and not mentioned:
        if category:
            src = profile.get("category_source") or "self-declared"
            replies.append((f"आपकी श्रेणी **{category}** {'DigiLocker (sandbox) जाति प्रमाणपत्र से सत्यापित' if profile.get('category_verified') else 'स्व-घोषित (अभी सत्यापित नहीं)'} है। इस श्रेणी की नोडल एजेंसी {corp['short']} — {corp['name']} है।" if H else
                            f"Your category is **{category}** — {'verified from a DigiLocker (sandbox) caste certificate' if profile.get('category_verified') else 'self-declared (not yet verified)'}. The nodal agency for this category is {corp['short']} — {corp['name']}."))
        else:
            replies.append(("आपकी श्रेणी अभी ज्ञात नहीं है। प्रोफ़ाइल में Aadhaar सत्यापित करें ताकि DigiLocker से जाति प्रमाणपत्र मिल सके — इससे SC/ST/OBC-विशिष्ट योजनाएँ सटीक दिखेंगी।" if H else
                            "We don't know your category yet. Verify Aadhaar in your profile so the caste certificate can be fetched from DigiLocker — then SC/ST/OBC-specific schemes can be matched precisely."))
    if "women" in intents:
        w = [s for s in match_schemes({**profile, "gender": "F"}, lang=lang, limit=12)["schemes"] if s.get("women_only") or "women" in s["tags"]]
        if w:
            replies.append((("महिलाओं के लिए विशेष लाभ वाली योजनाएँ:\n" if H else "Schemes with special benefits for women:\n") +
                            _bullet([f"{s['name'] if H else s['short']} — {s['max_amount_display'] or ''}; {_short(s['rate_note'])}" for s in w[:4]])))
            scheme_ids += [s["id"] for s in w[:4]]
    if "education" in intents and not mentioned and "why_recommended" not in intents:
        e = [s for s in match_schemes({**profile, "education_status": "pursuing"}, lang=lang, limit=12)["schemes"] if "education" in s["tags"]]
        if e:
            replies.append((("शिक्षा वित्तपोषण के विकल्प:\n" if H else "Education financing options:\n") +
                            _bullet([f"{s['name'] if H else s['short']} — {s['max_amount_display'] or ''}; {_short(s['rate_note'])}" for s in e[:4]])))
            scheme_ids += [s["id"] for s in e[:4]]
    if "subsidy" in intents:
        sub = [s for s in top if s["kind"] in ("subsidy", "interest_subsidy")] or [x for x in match_schemes(profile, lang=lang, limit=20)["schemes"] if x["kind"] in ("subsidy", "interest_subsidy")]
        if sub:
            replies.append((("सब्सिडी / ब्याज-सहायता विकल्प:\n" if H else "Subsidy / interest-support options:\n") +
                            _bullet([f"{s['name'] if H else s['short']} — {_short(s['purpose'], 140)}" for s in sub[:3]])))
            scheme_ids += [s["id"] for s in sub[:3]]
        else:
            replies.append(("आपकी प्रोफ़ाइल के लिए कोई प्रत्यक्ष सब्सिडी योजना नहीं मिली; PMEGP (सामान्य श्रेणी 15–25%, SC/ST/OBC/महिला 25–35%) विनिर्माण या सेवा इकाइयों के लिए जाँचें।" if H else
                            "No direct subsidy scheme matched your profile; check PMEGP (15–25% for general, 25–35% for SC/ST/OBC/women) if you are setting up a manufacturing or service unit."))
    if "income" in intents and not replies:
        replies.append((f"रियायती NSFDC / NBCFDC योजनाओं के लिए वार्षिक पारिवारिक आय सीमा ₹5 लाख है (NSTFDC: ₹3 लाख)। आपकी आय {fmt_inr(income)} है। बिना आय सीमा वाली योजनाएँ: PM मुद्रा, PMEGP, PM विश्वकर्मा, स्टैंड-अप इंडिया।" if H else
                        f"The annual family income ceiling for concessional NSFDC / NBCFDC schemes is ₹5 lakh (NSTFDC: ₹3 lakh). Your income is {fmt_inr(income)}. Schemes with no income ceiling: PM MUDRA, PMEGP, PM Vishwakarma, Stand-Up India."))
    if "other_schemes" in intents or "business_types" in intents or (not replies and not intents):
        shown = top[:5]
        if shown:
            head = (f"आपकी प्रोफ़ाइल ({category or 'श्रेणी अपुष्ट'}{', महिला' if is_woman else ''}, लागत {fmt_inr(cost)}) के लिए सबसे उपयुक्त योजनाएँ:\n" if H else
                    f"Best-matched schemes for your profile ({category or 'category unconfirmed'}{', woman' if is_woman else ''}, cost {fmt_inr(cost)}):\n")
            replies.append(head + _bullet([f"{s['name'] if H else s['short']} ({s['agency_short']}) — {s['max_amount_display'] or ''}; {_short(s['rate_note'], 80)}" for s in shown]) +
                           ("\n\nकिसी योजना का नाम लिखें और मैं पूरा विवरण दूँगा।" if H else "\n\nType a scheme's name and I will give you its full details."))
            scheme_ids += [s["id"] for s in shown]
        if matches["excluded"]:
            replies.append((("आय सीमा के कारण छोड़ी गई: " if H else "Skipped because of the income ceiling: ") + ", ".join(e["name"] for e in matches["excluded"][:3])))
    if "human" in intents:
        replies.append(("मानवीय सहायता के लिए अपने ज़िले के OSFDC / OBCFDCC कार्यालय या ज़िला कल्याण अधिकारी से संपर्क करें; PM-SURAJ पोर्टल पर भी हेल्पडेस्क है। यह प्रोटोटाइप कोई आधिकारिक वितरण चैनल नहीं है।" if H else
                        "For human help, contact your district OSFDC / OBCFDCC office or the District Welfare Officer; the PM-SURAJ portal also has a helpdesk. This prototype is not an official disbursement channel."))

    # 6) Greeting / thanks / fallback.
    if "greeting" in intents and len(replies) == 0:
        hello = (f"नमस्ते{(' ' + name) if name else ''}! मैं RinSetu सहायक हूँ। " if H else f"Hello{(' ' + name) if name else ''}! I'm RinSetu Sahayak. ")
        if core and core != "not_eligible":
            hello += (f"आपके लिए **{core_label}** सुझाई गई है। मैं ब्याज, EMI, दस्तावेज़, आवेदन प्रक्रिया या आपकी श्रेणी की अन्य योजनाओं के बारे में बता सकता हूँ।" if H else
                      f"You've been matched to the **{core_label}**. Ask me about interest, EMI, documents, how to apply, or other schemes for your category.")
        else:
            hello += ("मैं सरकारी ऋण योजनाओं, पात्रता और आवेदन प्रक्रिया में मदद कर सकता हूँ।" if H else "I can help with government loan schemes, eligibility and how to apply.")
        replies.append(hello)
    if "thanks" in intents and len(replies) == 0:
        replies.append(("आपका स्वागत है! शुभकामनाएँ — रिपोर्ट डाउनलोड करना न भूलें।" if H else "You're welcome! Good luck — don't forget to download your report."))
    if not replies:
        replies.append(("मुझे यह ठीक से समझ नहीं आया। आप पूछ सकते हैं: ब्याज दर, EMI, मोरेटोरियम, दस्तावेज़, आवेदन प्रक्रिया, निकटतम पार्टनर, या अपनी श्रेणी की योजनाएँ। किसी योजना का नाम (जैसे 'मुद्रा', 'PMEGP') भी लिख सकते हैं।" if H else
                        "I didn't quite get that. You can ask about: interest rate, EMI, moratorium, documents, how to apply, nearest partner, or schemes for your category. You can also type a scheme name (e.g. 'MUDRA', 'PMEGP')."))

    # Follow-up chips.
    S = SUGGESTIONS[lang]
    pool = list(S["after_recommendation"] if core and core != "not_eligible" else S["default"])
    if is_woman:
        pool = S["women"] + pool
    if core == "educational_loan":
        pool = S["education"] + pool
    if core in ("micro_finance", "term_loan"):
        pool = S["compare"] + S["subsidy"] + pool
    asked = message.lower()
    suggestions = [p for p in pool if p.lower() != asked.strip()][:4]

    # Dedupe scheme ids, preserve order.
    seen, ordered = set(), []
    for sid in scheme_ids:
        if sid not in seen:
            seen.add(sid); ordered.append(sid)
    return {
        "reply": "\n\n".join(replies),
        "engine": "rules",
        "intents": intents,
        "scheme_ids": ordered[:6],
        "suggestions": suggestions,
    }


def _kb_public(s: dict, lang: str) -> dict:
    from schemes_kb import _public
    return _public(s, lang)


def _compare_core(lang: str) -> str:
    mf, tl, el = SCHEME_INFO["micro_finance"], SCHEME_INFO["term_loan"], SCHEME_INFO["educational_loan"]
    if lang == "hi":
        return ("तीन मुख्य NSFDC योजनाओं की तुलना:\n"
                f"• माइक्रो फाइनेंस — ₹1.40 लाख तक की परियोजना, ऋण {fmt_inr(mf['max_loan_amount'])} तक, ब्याज {mf['interest_rate']}, मोरेटोरियम {mf['moratorium']}, अवधि 3 वर्ष तक। छोटे व्यापार / SHG के लिए।\n"
                f"• टर्म लोन — ₹1.40 लाख से ₹50 लाख तक की परियोजना, ऋण {fmt_inr(tl['max_loan_amount'])} तक, ब्याज {tl['interest_rate']}, मोरेटोरियम {tl['moratorium']}, अवधि 7 वर्ष तक। इकाइयों, वाहनों, विनिर्माण के लिए।\n"
                f"• शिक्षा ऋण — {fmt_inr(el['max_loan_amount'])} या शुल्क का 90%, ब्याज {el['interest_rate']}, मोरेटोरियम {el['moratorium']}, अवधि 12 वर्ष तक। व्यावसायिक / तकनीकी पाठ्यक्रमों के लिए।")
    return ("Comparison of the three core NSFDC schemes:\n"
            f"• Micro Finance — projects up to ₹1.40 lakh, loan up to {fmt_inr(mf['max_loan_amount'])}, interest {mf['interest_rate']}, moratorium {mf['moratorium']}, tenure up to 3 years. For petty trade / SHGs.\n"
            f"• Term Loan — projects from ₹1.40 lakh to ₹50 lakh, loan up to {fmt_inr(tl['max_loan_amount'])}, interest {tl['interest_rate']}, moratorium {tl['moratorium']}, tenure up to 7 years. For units, vehicles, manufacturing.\n"
            f"• Educational Loan — {fmt_inr(el['max_loan_amount'])} or 90% of fees, interest {el['interest_rate']}, moratorium {el['moratorium']}, tenure up to 12 years. For professional / technical courses.")


# --------------------------------------------------------------------------
# Optional LLM upgrade (grounded on the same knowledge base)
# --------------------------------------------------------------------------
def llm_available() -> Optional[str]:
    if ANTHROPIC_API_KEY:
        return "anthropic"
    if GEMINI_API_KEY:
        return "gemini"
    return None


def _system_prompt(profile: dict, lang: str, matches: dict) -> str:
    facts = {
        "applicant": {k: profile.get(k) for k in ("name", "category", "category_verified", "gender", "project_type",
                                                    "estimated_cost", "annual_income", "education_status", "state")},
        "recommendation": profile.get("recommendation"),
        "emi": profile.get("emi"),
        "core_scheme_facts": {k: {kk: vv for kk, vv in v.items()} for k, v in SCHEME_INFO.items() if k != "not_eligible"},
        "matched_schemes": [
            {k: s.get(k) for k in ("id", "name_en", "short", "agency_short", "categories", "purpose", "max_amount_display",
                                   "amount_note", "rate_note", "tenure_note", "moratorium_note", "income_note",
                                   "apply_via", "eligibility", "documents", "fit", "why", "source_url")}
            for s in matches["schemes"]
        ],
        "excluded_by_income": matches["excluded"],
        "nodal_corporation": matches["corporation"],
    }
    language = "Hindi (Devanagari script)" if lang == "hi" else "English"
    return (
        "You are RinSetu Sahayak, a concise assistant inside a government-scheme matching app for Indian applicants "
        "(SIH26092, Ministry of Social Justice & Empowerment). Answer ONLY from the FACTS JSON below. If something is not in the facts, "
        "say you don't have that detail and suggest checking with the channel partner (OSFDC / bank) or the PM-SURAJ portal. Never invent "
        "amounts, rates or eligibility rules. Never promise loan approval. Keep answers under 180 words, use short bullet points for lists, "
        f"and reply in {language}. Amounts in Indian format (₹1.25 lakh). When relevant, mention the applicant's verified category and the "
        "nodal corporation for it. Note that the Aadhaar/DigiLocker verification in this app is a sandbox.\n\nFACTS JSON:\n"
        + json.dumps(facts, ensure_ascii=False)
    )


def _call_anthropic(system: str, history: list[dict], message: str) -> str:
    model = LLM_MODEL or "claude-sonnet-4-5"
    msgs = [{"role": h["role"], "content": h["content"]} for h in history if h.get("role") in ("user", "assistant") and h.get("content")]
    msgs.append({"role": "user", "content": message})
    body = json.dumps({"model": model, "max_tokens": 600, "system": system, "messages": msgs}).encode()
    req = urllib.request.Request(
        "https://api.anthropic.com/v1/messages", data=body, method="POST",
        headers={"x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=LLM_TIMEOUT) as resp:
        data = json.loads(resp.read().decode())
    return "".join(block.get("text", "") for block in data.get("content", []) if block.get("type") == "text").strip()


def _call_gemini(system: str, history: list[dict], message: str) -> str:
    model = LLM_MODEL or "gemini-2.0-flash"
    contents = [{"role": "user" if h["role"] == "user" else "model", "parts": [{"text": h["content"]}]}
                for h in history if h.get("role") in ("user", "assistant") and h.get("content")]
    contents.append({"role": "user", "parts": [{"text": message}]})
    body = json.dumps({"system_instruction": {"parts": [{"text": system}]}, "contents": contents,
                       "generationConfig": {"maxOutputTokens": 600, "temperature": 0.3}}).encode()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
    req = urllib.request.Request(url, data=body, method="POST", headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=LLM_TIMEOUT) as resp:
        data = json.loads(resp.read().decode())
    cands = data.get("candidates") or []
    parts = (cands[0].get("content", {}).get("parts", []) if cands else [])
    return "".join(p.get("text", "") for p in parts).strip()


def chat(message: str, profile: Optional[dict] = None, history: Optional[list[dict]] = None, lang: str = "en") -> dict:
    profile = profile or {}
    history = (history or [])[-8:]
    lang = lang if lang in ("en", "hi") else "en"
    base = rule_reply(message, profile, lang)

    provider = llm_available()
    if provider:
        try:
            matches = match_schemes(profile, lang=lang, limit=8)
            system = _system_prompt(profile, lang, matches)
            text = _call_anthropic(system, history, message) if provider == "anthropic" else _call_gemini(system, history, message)
            if text:
                # Keep the rule engine's structured extras (scheme cards, chips) under the LLM's prose.
                return {**base, "reply": text, "engine": f"llm:{provider}"}
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, KeyError, ValueError, OSError) as e:
            print(f"[chat] LLM ({provider}) failed, using rule engine: {e}")
            base["engine"] = f"rules (llm:{provider} unavailable)"
    return base


if __name__ == "__main__":
    prof = {"name": "Sanjukta", "category": "SC", "category_verified": True, "gender": "F", "project_type": "small_business",
            "estimated_cost": 120000, "annual_income": 300000, "education_status": "not_applicable",
            "recommended_scheme": "micro_finance",
            "recommendation": {"confidence_score": 0.975, "decision_source": "model", "eligible_loan_amount": 108000,
                                "reasoning": "Estimated project cost is within the Rs 1.40 lakh Micro Finance limit."}}
    for q in ["hi", "why was this recommended?", "what is the interest rate and moratorium?", "which other schemes can I get?",
              "tell me about mudra", "documents needed", "how to apply", "schemes for women", "compare micro finance and term loan",
              "मुझे और कौन सी योजनाएँ मिल सकती हैं?", "asdfgh"]:
        r = chat(q, prof, lang="hi" if any("ऀ" <= ch <= "ॿ" for ch in q) else "en")
        print("Q:", q, "| intents:", r["intents"], "| engine:", r["engine"])
        print(r["reply"][:600])
        print("  chips:", r["suggestions"], "| schemes:", r["scheme_ids"])
        print("-" * 60)

"""
End-to-end API checks against a running backend (default http://localhost:8000).
Run:  python test_api.py
"""

import json
import sys
import urllib.error
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
PASS = FAIL = 0


def call(method, path, body=None, token=None, expect=200):
    """expect=None accepts any status and returns the payload."""
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            status, payload = r.status, json.loads(r.read().decode() or "null")
    except urllib.error.HTTPError as e:
        status, payload = e.code, json.loads(e.read().decode() or "null")
    if expect is not None:
        assert status == expect, f"{method} {path} -> {status} (expected {expect}): {payload}"
    return payload


def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ok   {name}")
    else:
        FAIL += 1
        print(f"  FAIL {name} {detail}")


print("== health / meta")
h = call("GET", "/health")
check("health ok", h["status"] == "ok")
m = call("GET", "/meta")
check("meta has model vocabularies", "higher_education" in m["project_types"] and "pursuing" in m["education_statuses"])

print("== recommend")
r = call("POST", "/recommend", {"project_type": "small_business", "estimated_cost": 120000, "annual_income": 350000, "education_status": "not_applicable"})
check("micro finance for 1.2L project", r["recommended_scheme"] == "micro_finance", r["recommended_scheme"])
check("eligible loan = 90% of cost", r["eligible_loan_amount"] == 108000, r["eligible_loan_amount"])
check("related schemes present", len(r["related_schemes"]) > 0)
r = call("POST", "/recommend", {"project_type": "higher_education", "estimated_cost": 800000, "annual_income": 400000, "education_status": "pursuing", "lang": "hi"})
check("education loan for pursuing student", r["recommended_scheme"] == "educational_loan")
check("hindi reasoning returned", any("ऀ" <= ch <= "ॿ" for ch in r["reasoning"]))
r = call("POST", "/recommend", {"project_type": "manufacturing", "estimated_cost": 3000000, "annual_income": 450000, "education_status": "not_applicable"})
check("term loan for 30L project", r["recommended_scheme"] == "term_loan")
r = call("POST", "/recommend", {"project_type": "trade", "estimated_cost": 200000, "annual_income": 700000, "education_status": "not_applicable"})
check("income > 5L -> not eligible by rule", r["recommended_scheme"] == "not_eligible" and r["decision_source"] == "rule:income_ceiling")
check("not eligible still lists no-income-cap schemes", any("no_income_cap" in s["tags"] for s in r["related_schemes"]))
r = call("POST", "/recommend", {"project_type": "small_business", "estimated_cost": 100000, "annual_income": 500000, "education_status": "not_applicable"})
check("income exactly 5L is eligible (mask fix)", r["recommended_scheme"] != "not_eligible", r["recommended_scheme"])
r = call("POST", "/recommend", {"project_type": "services", "estimated_cost": 6000000, "annual_income": 300000, "education_status": "not_applicable"})
check("cost > 50L -> not eligible by rule", r["decision_source"] == "rule:cost_exceeds_max_scheme_limit")
r = call("POST", "/recommend", {"project_type": "education", "estimated_cost": 100000, "annual_income": 300000, "education_status": "graduate"}, expect=400)
check("unknown vocabulary rejected with 400", "project_type" in r["detail"])

print("== calculate-emi")
e = call("POST", "/calculate-emi", {"scheme": "micro_finance", "principal": 120000, "tenure_months": 36, "moratorium_months": 3})
check("default rate = scheme concessional rate", e["annual_rate_percent"] == 6.5, e["annual_rate_percent"])
check("schedule length = tenure + moratorium", len(e["schedule"]) == 39)
check("schedule balances to zero", e["schedule"][-1]["outstanding_balance"] == 0.0)
sum_principal = round(sum(row["principal_component"] for row in e["schedule"]), 0)
check("principal components sum to effective principal", abs(sum_principal - e["effective_principal"]) < 2, f"{sum_principal} vs {e['effective_principal']}")
e2 = call("POST", "/calculate-emi", {"scheme": "term_loan", "principal": 500000, "tenure_months": 60, "annual_rate": 12, "moratorium_months": 6})
check("annual_rate alias honoured", e2["annual_rate_percent"] == 12.0)
check("rate outside range flagged", e2["rate_note"] is not None)
bad = call("POST", "/calculate-emi", {"scheme": "micro_finance", "principal": 200000, "tenure_months": 36}, expect=400)
check("principal above max -> 400 with message", "exceeds" in bad["detail"])
bad = call("POST", "/calculate-emi", {"scheme": "micro_finance", "principal": 100000, "tenure_months": 0}, expect=400)
check("tenure 0 -> 400 (not 500)", "Tenure" in bad["detail"])

print("== locate-partners")
p = call("POST", "/locate-partners", {"user_lat": 20.4625, "user_lon": 85.883, "recommended_scheme": "micro_finance", "radius_km": 50})
check("partners found near Cuttack", len(p) >= 5, len(p))
check("healthy partners rank first", all(x["eligible_for_disbursement"] for x in p[:3]))
check("exclusion reasons on unhealthy", all(x["exclusion_reason"] for x in p if not x["eligible_for_disbursement"]))
check("enriched fields present", all(k in p[0] for k in ("town", "district", "npa_percent", "status_label", "rank")))
p2 = call("POST", "/locate-partners", {"latitude": 20.4625, "longitude": 85.883, "recommended_scheme": "term_loan", "radius_km": 50})
check("latitude/longitude aliases accepted", len(p2) > 0)
call("POST", "/locate-partners", {"user_lat": 20.4, "user_lon": 85.8, "recommended_scheme": "not_eligible"}, expect=400)
check("not_eligible scheme rejected", True)

print("== schemes & chat (anonymous)")
s = call("GET", "/schemes?category=ST")
check("ST scheme list", any(x["id"] == "nstfdc_term_loan" for x in s) and not any(x["id"] == "nsfdc_term_loan" for x in s))
mt = call("POST", "/schemes/match", {"profile": {"category": "OBC", "gender": "F", "project_type": "services", "estimated_cost": 600000, "annual_income": 400000, "education_status": "not_applicable", "recommended_scheme": "term_loan"}})
check("OBC match leads with NBCFDC", mt["schemes"][0]["id"].startswith("nbcfdc"), mt["schemes"][0]["id"])
c = call("POST", "/chat", {"message": "what documents do I need?", "profile": {"category": "SC", "recommended_scheme": "micro_finance", "estimated_cost": 120000}})
check("chat answers documents", "caste certificate" in c["reply"].lower())
c = call("POST", "/chat", {"message": "मुद्रा योजना के बारे में बताओ", "lang": "hi", "profile": {"recommended_scheme": "term_loan"}})
check("hindi chat mentions MUDRA", "मुद्रा" in c["reply"] or "MUDRA" in c["reply"])

print("== aadhaar sandbox + accounts")
ids = call("GET", "/sandbox/demo-identities")["identities"]
check("demo identities listed", len(ids) >= 5)
v = call("POST", "/aadhaar/validate", {"aadhaar_number": "1234 5678 9012"})
check("bad checksum rejected", v["valid"] is False)
demo = next(i for i in ids if i["category"] == "SC")
otp = call("POST", "/aadhaar/otp/send", {"aadhaar_number": demo["aadhaar_number"], "mobile": "9999999999", "name": "X"})
check("OTP sent to linked mobile (mismatch flagged)", otp["mobile_matches_aadhaar"] is False and otp["otp_sent_to"].endswith(demo["mobile"][-4:]))
bad = call("POST", "/aadhaar/otp/verify", {"txn_id": otp["txn_id"], "otp": "000000"}, expect=400)
check("wrong OTP rejected", "Incorrect" in bad["detail"])
ver = call("POST", "/aadhaar/otp/verify", {"txn_id": otp["txn_id"], "otp": otp["demo_otp"]})
check("OTP verified returns KYC name", ver["verified"] and ver["name"] == demo["name"])
cert = call("POST", "/aadhaar/category", {"txn_id": otp["txn_id"]})
check("DigiLocker sandbox returns SC certificate", cert["found"] and cert["category"] == "SC")

import random
# Deterministic account for the seeded SC identity so the suite can be re-run
# against the same database: register the first time, log in afterwards.
phone = demo["mobile"]
# Same password the UI's demo-identity prefill uses, so both suites share the account.
reg = call("POST", "/auth/register", {"name": demo["name"], "phone": phone, "password": "demo1234", "email": f"{phone}@example.com", "aadhaar_txn_id": otp["txn_id"]}, expect=None)
if reg.get("token"):
    check("register returns verified user", reg["user"]["aadhaar_verified"] and reg["user"]["category"] == "SC" and reg["user"]["category_verified"])
else:
    check("re-run: seeded identity already registered (409)", "already" in reg.get("detail", ""), reg)
    reg = call("POST", "/auth/login", {"identifier": phone, "password": "demo1234"})
tok = reg["token"]
dup = call("POST", "/auth/register", {"name": "Dup", "phone": phone, "password": "demo1234"}, expect=409)
check("duplicate phone -> 409", "already" in dup["detail"])
me = call("GET", "/auth/me", token=tok)
check("me works", me["phone"] == phone and me["aadhaar_masked"].endswith(demo["aadhaar_number"][-4:]))
lg = call("POST", "/auth/login", {"identifier": phone, "password": "demo1234"})
check("login by phone", lg["user"]["id"] == me["id"])
lg2 = call("POST", "/auth/login", {"identifier": me["email"] or f"{phone}@example.com", "password": "demo1234"})
check("login by email", lg2["user"]["id"] == me["id"])
call("POST", "/auth/login", {"identifier": phone, "password": "wrong"}, expect=401)
check("wrong password -> 401", True)
r = call("POST", "/recommend", {"project_type": "small_business", "estimated_cost": 120000, "annual_income": 350000, "education_status": "not_applicable"}, token=tok)
check("recommend uses logged-in category", r["inputs"]["category"] == "SC" and r["nodal_corporation"]["short"] == "NSFDC")
c = call("POST", "/chat", {"message": "which schemes can I get?", "profile": {"recommended_scheme": "micro_finance", "estimated_cost": 120000, "annual_income": 350000}}, token=tok)
check("chat uses logged-in category", "SC" in c["reply"])

# unknown-but-valid Aadhaar auto-enrol + self-declared category
from aadhaar import verhoeff_check_digit
num = f"6{random.randint(1000000000, 9999999999)}"; num += str(verhoeff_check_digit(num))
otp2 = call("POST", "/aadhaar/otp/send", {"aadhaar_number": num, "mobile": "9123456780", "name": "Test Person", "gender": "M"})
check("unknown valid Aadhaar auto-enrolled", otp2["source"] == "uidai-sandbox-autoenrolled" and otp2["mobile_matches_aadhaar"] is True)
call("POST", "/aadhaar/otp/verify", {"txn_id": otp2["txn_id"], "otp": otp2["demo_otp"]})
cert2 = call("POST", "/aadhaar/category", {"txn_id": otp2["txn_id"]})
check("no certificate -> self-declare path", cert2["found"] is False)
phone2 = f"8{random.randint(100000000, 999999999)}"
reg2 = call("POST", "/auth/register", {"name": "Test Person", "phone": phone2, "password": "secret123", "aadhaar_txn_id": otp2["txn_id"], "category_declared": "OBC"})
check("self-declared category stored unverified", reg2["user"]["category"] == "OBC" and reg2["user"]["category_verified"] is False)

# unverified account + link later
phone3 = f"7{random.randint(100000000, 999999999)}"
reg3 = call("POST", "/auth/register", {"name": "No Aadhaar Yet", "phone": phone3, "password": "secret123", "category_declared": "GEN"})
check("register without Aadhaar allowed (flagged)", reg3["user"]["aadhaar_verified"] is False)
demo2 = next(i for i in ids if i["category"] == "ST")
otp3 = call("POST", "/aadhaar/otp/send", {"aadhaar_number": demo2["aadhaar_number"], "mobile": demo2["mobile"]})
call("POST", "/aadhaar/otp/verify", {"txn_id": otp3["txn_id"], "otp": otp3["demo_otp"]})
link = call("POST", "/auth/link-aadhaar", {"aadhaar_txn_id": otp3["txn_id"]}, token=reg3["token"], expect=None)
if "user" in link:
    check("link Aadhaar later upgrades category to verified ST", link["user"]["category"] == "ST" and link["user"]["category_verified"])
else:
    check("re-run: ST identity already linked elsewhere (409)", "already linked" in link.get("detail", ""), link)

print("== assessments")
aid = f"a-{random.randint(1000, 999999)}"
before = len(call("GET", "/assessments", token=tok))
sv = call("POST", "/assessments", {"id": aid, "payload": {"status": "completed", "recommendation": {"recommended_scheme": "micro_finance"}}}, token=tok)
check("assessment saved", sv["id"] == aid)
lst = call("GET", "/assessments", token=tok)
check("assessment listed", len(lst) == before + 1 and any(a["id"] == aid for a in lst))
call("GET", f"/assessments/{aid}", token=tok)
call("DELETE", f"/assessments/{aid}", token=tok)
check("assessment deleted", len(call("GET", "/assessments", token=tok)) == before)
call("GET", "/assessments", expect=401)
check("assessments need auth", True)
call("POST", "/auth/logout", token=tok)
call("GET", "/auth/me", token=tok, expect=401)
check("logout invalidates token", True)

print(f"\n{PASS} passed, {FAIL} failed")
sys.exit(1 if FAIL else 0)

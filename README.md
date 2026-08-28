# RinSetu (ऋण सेतु) — AI-driven scheme matching for marginalised entrepreneurs

**Smart India Hackathon 2026 · Problem statement SIH26092 · Ministry of Social Justice & Empowerment**

RinSetu matches an applicant to the right concessional scheme (Micro Finance ≤ ₹1.40 lakh, Term Loan ≤ ₹50 lakh,
Educational Loan), calculates a real EMI with the scheme's moratorium, and routes the application to the nearest
channel partner whose funds are healthy — in English or Hindi. Identity and SC/ST/OBC category are established through
an Aadhaar-OTP + DigiLocker sandbox, and a bilingual assistant grounded in a knowledge base of 33 official schemes
explains the recommendation and suggests category-specific alternatives.

```
┌────────────────────────── React + TypeScript + Vite + Tailwind ───────────────────────────┐
│ Landing · Register (Aadhaar OTP → DigiLocker category) · Dashboard · 5-step Assessment     │
│ (Project → Recommendation → Loan/EMI → Partners map → Report) · Profile · Chat drawer · EN/HI│
└───────────────────────────────┬────────────────────────────────────────────────────────────┘
                                │ JSON over HTTP (axios, bearer token)
┌───────────────────────────────┴──────────────── FastAPI (Python 3.9+)  ───────────────────┐
│ /recommend        rule gates (₹5 L income, ₹50 L cost) + RandomForest (300 trees, sklearn) │
│ /calculate-emi    reducing-balance EMI, moratorium capitalised, full amortisation schedule │
│ /locate-partners  haversine distance → scheme match → fund-health ranking, NPA exclusion   │
│ /chat, /schemes   rule engine over data/schemes.json (33 schemes) · optional LLM grounding │
│ /aadhaar/*        Verhoeff checksum · sandbox OTP · mock DigiLocker caste certificate      │
│ /auth/*, /assessments   SQLite accounts (PBKDF2), sessions, saved reports                  │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

## 1. Run it (two terminals)

Open the extracted folder (the one that contains `backend/` and `frontend/`) in VS Code, then open two terminals.

**Terminal 1 — backend** (Python 3.9 or newer; 3.9, 3.11 and 3.12 tested)

```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
# API docs: http://localhost:8000/docs   (health: http://localhost:8000/health shows "model": "loaded")
```

**Terminal 2 — frontend** (Node 18+; 22 tested)

```bash
cd frontend
npm install
npm run dev
# open http://localhost:5173
```

Windows: double-click `run_backend.bat` and `run_frontend.bat` instead. macOS/Linux: `./run_backend.sh` and `./run_frontend.sh`.
If `npm install` is impossible at the venue, `cd frontend && python serve_dist.py` serves the pre-built copy on port 5173.

If the trained model cannot be unpickled on a machine (very old scikit-learn), the API keeps running on a rule-based
fallback and marks every recommendation `decision_source = "rule:fallback_model_unavailable"`; `/health` reports it.

Optional configuration: copy `backend/.env.example` to `backend/.env`. Everything works with no `.env` at all.
To reset all demo accounts and saved reports before a presentation, stop the backend and delete `backend/rinsetu.db`.
To point the frontend at a backend on another machine, create `frontend/.env` with `VITE_API_URL=http://<host>:8000`.

## 2. Three-minute demo script

1. **Landing → Create account.** Click a *demo identity* (e.g. **Sanjukta Behera · SC**) — it pre-fills name, mobile,
   password (`demo1234`) and the Aadhaar number. Continue → **Send OTP** → the sandbox shows the OTP on screen →
   **Verify** → e-KYC details appear → the DigiLocker sandbox fetches the **SC caste certificate** → Continue.
   *Talking point: real Verhoeff checksum; the full Aadhaar number is never stored; OTP goes to the Aadhaar-linked
   mobile even if the user typed a different one.*
2. **Dashboard** shows verified identity, nodal corporation (NSFDC for SC) and schemes for the profile.
3. **New assessment.** Manufacturing (education status locks itself to *Not applicable*) · cost ₹30,00,000 · income ₹4,20,000 → **Get recommendation**.
   *Term Loan Scheme, model decision 99.7 %, eligible loan ₹27 lakh (90 %), class probabilities, "Schemes for you"
   ranked for an SC woman (NSFDC Term Loan, PMEGP 35 % subsidy, …).*
4. **Loan planning.** Drag the sliders — EMI, interest split, balance curve and the schedule update live from
   `/calculate-emi` (moratorium interest is capitalised; try 6 → 12 months).
5. **Partners.** *Use demo location (Cuttack)* → ranked map + cards. Healthy partners first; the two "High NPA"
   branches are visibly **excluded from disbursement**. Click *Route my application here* on #1.
6. **Report → Save to my account → Download / print PDF.** Switch the toggle to **हिंदी** at any point — every screen,
   the recommendation reasoning and the assistant switch language.
7. Open **Ask the assistant**: "why was this recommended?", "which other schemes can I get?", "documents", "how to apply",
   "tell me about mudra", or the same in Hindi.

Other demo identities: **Rakesh Naik (ST)**, **Priyanka Sahoo (OBC, student → Educational Loan)**,
**Amit Mohanty (GEN → routed to MUDRA/PMEGP; try income ₹7 lakh for the *not eligible* path)**,
**Nilima Jena (Aadhaar verifies but no certificate in DigiLocker → self-declaration path)**.
Any other 12-digit number with a valid Verhoeff checksum also works (the sandbox auto-enrols it).

## 3. What is real and what is a sandbox

| Component | Status |
|---|---|
| Scheme recommender | Real scikit-learn RandomForest (`scheme_recommender_model.joblib`) behind explicit policy rules; `decision_source` tells you which one decided |
| EMI calculator | Real reducing-balance maths with moratorium capitalisation and amortisation schedule |
| Partner locator | Real haversine + ranking logic; **partner directory and fund figures are illustrative sample data** for coastal Odisha |
| Scheme knowledge base | 33 schemes curated from official pages (NSFDC, NBCFDC, NSTFDC, NSKFDC, NMDFC, NDFDC, MUDRA, PMEGP, PM Vishwakarma, PM SVANidhi, PM-Vidyalaxmi, Odisha OSFDC/OBCFDCC/Mission Shakti) with source URLs, checked Aug 2026 |
| Assistant | Rule engine works offline; set `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` in `backend/.env` to upgrade to LLM answers grounded in the same facts |
| Aadhaar OTP / e-KYC | **Sandbox.** Real checksum validation and data minimisation; OTP delivery and e-KYC are simulated. Production: UIDAI Authentication API via a licensed AUA/KUA |
| Category (caste certificate) | **Sandbox.** Aadhaar stores no caste; production pulls the state-issued certificate through the DigiLocker Issued Documents API |
| Accounts & saved reports | Real (SQLite, PBKDF2 password hashing, bearer sessions) |

## 4. API summary

| Method & path | Purpose |
|---|---|
| `POST /recommend` | `{project_type, estimated_cost, annual_income, education_status, lang?, category?, gender?}` → scheme, confidence, reasoning, limits, eligible loan, related schemes |
| `POST /calculate-emi` | `{scheme, principal, tenure_months, annual_rate_percent?, moratorium_months?}` → EMI, totals, schedule |
| `POST /locate-partners` | `{user_lat, user_lon, recommended_scheme, radius_km?, lang?}` → ranked partners with `eligible_for_disbursement` |
| `POST /chat` · `POST /schemes/match` · `GET /schemes` | Assistant and category-aware scheme matching |
| `POST /aadhaar/otp/send` · `/aadhaar/otp/verify` · `/aadhaar/category` · `GET /sandbox/demo-identities` | Identity sandbox |
| `POST /auth/register` · `/auth/login` · `GET /auth/me` · `POST /auth/logout` · `/auth/link-aadhaar` · `/auth/category` | Accounts |
| `GET/POST /assessments` · `GET/DELETE /assessments/{id}` | Saved reports |
| `GET /health` · `GET /meta` | Status and form vocabularies |

Vocabularies the model understands: `project_type ∈ {small_business, trade, services, manufacturing, agriculture,
higher_education, vocational_training}`, `education_status ∈ {not_applicable, pursuing, vocational}`.

## 5. Tests

```bash
cd backend && python test_api.py        # 55 end-to-end API checks against a running backend
cd frontend && npx tsc --noEmit && npm run build
```

## 6. Project layout

```
backend/
  main.py               FastAPI app and all routes
  inference.py          rule gates + RandomForest recommender, scheme facts, EN/HI reasoning
  financial_calculator.py  EMI + amortisation schedule
  partner_locator.py / partner_ranker.py   haversine, radius filter, fund-health ranking
  schemes_kb.py         knowledge-base loader + category-aware matcher
  chatbot.py            rule engine (+ optional Anthropic / Gemini grounding)
  aadhaar.py            Verhoeff, OTP sandbox, mock DigiLocker
  auth.py / db.py       accounts, sessions, assessments (SQLite)
  data/schemes.json     the knowledge base (source-linked)
  data/aadhaar_registry.json, caste_certificates.json   seeded demo identities
  channel_partners.csv  illustrative partner directory (40 partners, coastal Odisha)
  test_api.py           API test-suite
frontend/src/
  api/                  one module per backend endpoint group (axios)
  i18n/                 en.ts, hi.ts dictionaries + LanguageContext
  context/              AuthContext (server sessions), AssessmentContext (wizard state + saved reports)
  components/           ui primitives · layout · assessment steps · auth (Aadhaar) · chat · schemes
  pages/                Landing, Login, Register, Dashboard, Assessment, Report, Profile
```

## 7. Known limitations (say them before the judges do)

* Partner coordinates, NPA and utilisation figures are synthetic; real deployment reads the corporations' MIS.
* Identity verification is a sandbox; production requires AUA/KUA licensing and DigiLocker onboarding.
* CORS is wide open for the demo.
* The RandomForest was trained on synthetic applicant profiles labelled from the guideline cut-offs (real allocation
  data was not available); the hard limits are therefore enforced as rules, the model only ranks the valid options, and
  `education_status` is normalised to the project type (course vs business) before inference.

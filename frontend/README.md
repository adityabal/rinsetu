# RinSetu frontend

React 18 + TypeScript + Vite + Tailwind. See the root `README.md` for the full setup and demo script.

```bash
npm install
npm run dev        # http://localhost:5173, expects the backend at http://localhost:8000
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

Set `VITE_API_URL` in `.env` to point at a backend on another host.

* `src/api/` — one module per backend endpoint group; the only place that talks to the backend.
* `src/i18n/` — English and Hindi dictionaries; every user-facing string goes through `useLanguage()`.
* `src/context/` — `AuthContext` (server sessions), `AssessmentContext` (wizard state persisted across refreshes,
  saved reports from `/assessments`).
* `src/components/assessment/` — the five wizard steps; `components/auth/` — Aadhaar OTP + DigiLocker sandbox flow;
  `components/chat/` — the assistant drawer.

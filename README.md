# MediMe
Demo Link : <https://medime-jip2.onrender.com/app>
**A safety-first medical triage and personal health-record platform, built as a MERN stack app.**

MediMe lets a person describe symptoms, attach a medical report, and receive a cautious, structured next step: possible causes to discuss, how urgent it is, precautions, questions for a doctor, report values worth discussing, and nearby care. It keeps a private health timeline so later consultations can notice patterns.

> **Safety boundary — please read first.** MediMe is an educational triage tool, **not a doctor**. It does **not** produce a definitive diagnosis or a prescription. It never names a medicine, suggests a dose, or tells someone to start or stop treatment. Only a licensed clinician who examines the person can decide diagnosis and treatment. For emergencies, the app directs people to **108 / 112** (India).

The product requirement mentioned "exact disease, prescription, and treatment to start". Those parts were deliberately **not** implemented as autonomous medical advice, because an app cannot safely diagnose or prescribe without a licensed clinician. MediMe replaces them with a safer workflow: possibilities marked as *possible / less likely / needs exclusion*, an urgency level, and a printable doctor-ready summary. The result page also explains why no prescription is generated.

---

## What is included

- **Accounts** — signup, login, JWT sessions, password hashing with bcrypt.
- **Health profile** — age, sex, blood group, allergies, long-term conditions, current medicines, emergency contact.
- **Reports** — upload PDF, DOCX, TXT, CSV, PNG, JPEG or WebP; extract text; view/download/delete; add notes; mark unreadable files for manual text.
- **AI-assisted triage** — a structured summary with urgency, possible causes, red flags, precautions, tests to discuss, doctor questions, report highlights and a suggested specialist.
- **Rule-based safety engine** — always runs, even without an AI key. It detects emergency warning signs, checks report values and sets a minimum urgency.
- **Health history** — every consultation is stored; later checks can use the profile, selected reports and the last five consultations.
- **Nearby care** — hospitals, clinics, doctors and pharmacies around the user, with distance, directions, call links and specialist search.
- **Dashboard, history, print/PDF view** — responsive desktop and mobile UI.
- **Demo mode** — the whole app works without an AI key; the UI clearly labels rule-based output.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Lucide icons, custom CSS design system |
| Backend | Node.js 20+, Express 5 |
| Database | MongoDB with Mongoose 9 (local MongoDB or MongoDB Atlas) |
| Auth | JWT bearer tokens + bcryptjs |
| File parsing | `pdf-parse` v2, `mammoth`, Tesseract.js (English OCR) |
| AI (optional) | Any OpenAI-compatible `/chat/completions` provider with JSON mode |
| Nearby care | Google Places API (New) if key configured, otherwise OpenStreetMap Overpass; Google Maps links as fallback |
| Tests | Node's built-in test runner + Supertest |

**Why not Neon?** Neon is PostgreSQL. This project is a MERN app and uses MongoDB with document models for reports, profiles and consultations. Neon is therefore not required. If you later want Postgres, replace the Mongoose models and data-access calls (the route/service structure can stay).

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  React + Vite SPA (client/)                                 │
│  Landing · Auth · Dashboard · Consult · Result · Reports   │
│  History · Nearby care · Profile                            │
└───────────────────────────┬─────────────────────────────────┘
                            │ JSON / multipart, Bearer JWT
┌───────────────────────────▼─────────────────────────────────┐
│  Express API (server/src)                                   │
│                                                             │
│  /api/auth          register, login, me                     │
│  /api/profile       patient health context                  │
│  /api/reports       upload, extract, view, notes, delete    │
│  /api/consultations create triage, list, detail, delete     │
│  /api/providers     nearby hospitals/clinics/pharmacies     │
│                                                             │
│  ┌──────────────────────┐   ┌────────────────────────────┐  │
│  │ local triage engine  │   │ AI adapter (optional)      │  │
│  │ red flags + KB +     │──▶│ prompt → JSON → zod →      │  │
│  │ report parser        │   │ scrub → merge with local   │  │
│  └──────────────────────┘   └────────────────────────────┘  │
└───────────────┬───────────────────────────┬─────────────────┘
                │                           │
        ┌───────▼────────┐          ┌───────▼──────────────┐
        │ MongoDB        │          │ Maps providers       │
        │ users, profiles│          │ Google Places /      │
        │ reports,       │          │ OpenStreetMap        │
        │ consultations  │          │ (fallback links)     │
        └────────────────┘          └──────────────────────┘
```

The AI is an **enricher**, not the source of truth. The deterministic engine runs first and keeps a veto: AI urgency can only be raised, local red flags can never be removed, and medicine names/doses are scrubbed from the model's output.

---

## Quick start

### Prerequisites

- Node.js **20.19 or newer** (the project was built with Node 20.20)
- npm 10+
- A MongoDB connection string: local MongoDB (`mongodb://127.0.0.1:27017/medime`) or a free MongoDB Atlas cluster.

### 1. Install

```bash
npm install
```

This installs both workspaces (`client` and `server`) from the root.

### 2. Configure the API

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and set at least:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/medime
JWT_SECRET=some-long-random-string
```

The AI and Google Maps keys can stay blank — see [AI modes](#ai-modes) and [Nearby care](#nearby-care).

### 3. Seed demo data (optional)

With MongoDB running:

```bash
npm run seed
```

This creates a demo account with a profile, three reports and one consultation:

```
Email:    demo@medime.app
Password: Demo@1234
```

### 4. Run in development

```bash
npm run dev
```

- Web app: <http://localhost:5173>
- API: <http://localhost:5000>
- Vite proxies `/api` to the API.

### 5. Build and run as one service

```bash
npm run build
NODE_ENV=production npm start
```

The Express server serves `client/dist` and the API from the same origin at <http://localhost:5000>. Set `JWT_SECRET` in production — the API refuses to start without it.

---

## Environment variables

All server variables live in `server/.env` (see `server/.env.example`).

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | no | `development` / `production` / `test` |
| `PORT` | no | API port, default `5000` |
| `MONGODB_URI` | yes | MongoDB Atlas or local connection string |
| `JWT_SECRET` | yes in production | Signs login tokens; use a long random value |
| `JWT_EXPIRES_IN` | no | Token lifetime, default `7d` |
| `CLIENT_ORIGIN` | no | Comma-separated allowed browser origins for cross-origin API calls; same-origin is always allowed |
| `OPENAI_API_KEY` | no | Enables the AI summary when set together with `OPENAI_MODEL` |
| `OPENAI_BASE_URL` | no | OpenAI-compatible base URL, default `https://api.openai.com/v1` |
| `OPENAI_MODEL` | no | Model ID available on your account (must support JSON mode) |
| `OPENAI_TIMEOUT_MS` | no | AI request timeout, default `45000` |
| `GOOGLE_MAPS_API_KEY` | no | Google Places API (New) key for nearby care |
| `OCR_ENABLED` | no | Set `false` to disable Tesseract image OCR |
| `MAX_FILE_MB` | no | Upload limit, default `10` |
| `AI_RATE_LIMIT` | no | Consultations per IP per 15 minutes, default `20` |

Client variable (optional): `VITE_API_URL` — API base URL if the frontend is hosted separately. Leave blank for same-origin or the Vite dev proxy.

---

## AI modes

The API reports its mode at `GET /api/health` (`"ai": "demo"` or `"configured"`).

| Mode | When | What the user sees |
| --- | --- | --- |
| `demo` | No `OPENAI_API_KEY` or no `OPENAI_MODEL` | Rule-based summary from the local safety engine; a blue "Demo triage" notice |
| `ai` | Key + model set and the provider returns valid JSON | AI-assisted summary, checked and merged with the local safety baseline |
| `fallback` | Provider error, timeout, quota, or malformed response | Rule-based summary plus an amber notice with the provider status and what to fix |

To enable AI:

```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=<a model available to your account that supports JSON mode>
# optional for Groq, Together, OpenRouter, a local gateway, etc.
OPENAI_BASE_URL=https://api.openai.com/v1
```

Notes:

- There is no model discovery or fallback model list. The model comes from one place: `OPENAI_MODEL`.
- A 401/403 notice tells you to check `OPENAI_API_KEY` and model access. A 429 notice says the provider is rate-limited or out of quota. A 400/404 notice points at `OPENAI_MODEL` / provider settings.
- The model is instructed never to diagnose definitively or name medicines. Output is parsed with Zod and then scrubbed for medicine names, doses and start/stop instructions. This is a guardrail, not a guarantee — review the system prompt and safety tests before production use.

The prompt lives in `server/src/services/ai/triagePrompt.js`; the merge/fallback logic is in `server/src/services/ai/aiTriage.js`.

---

## Nearby care

`GET /api/providers/nearby` needs the user's browser location.

1. If `GOOGLE_MAPS_API_KEY` is set, the API calls **Google Places API (New) `searchNearby`** with a field mask and returns normalized places.
2. Otherwise it calls the **OpenStreetMap Overpass API** for hospitals, clinics, doctors and pharmacies.
3. If live search is unreachable, the response is still `200` with `source: "links"` and ready-made **Google Maps search links** (hospitals, pharmacies, and the suggested specialist). The UI shows those as fallback buttons.

Geolocation requires **HTTPS** (or `localhost`). The location is sent to the API for the search and is **not stored**.

---

## Safety design

### 1. Red-flag rules run before anything else

`server/src/services/triage/redFlags.js` checks for emergency patterns, including:

- chest pain/pressure, difficulty breathing, stroke warning signs, fainting, seizure
- sudden severe headache, stiff neck with fever, severe bleeding/vomiting blood
- suicidal thoughts or self-harm (routes to Tele-MANAS 14416 / 112, with a Mental Health Professional suggestion)
- anaphylaxis, poisoning/overdose, bleeding or severe pain in pregnancy
- fever in a baby under 3 months
- severe symptoms rated 9–10/10 (urgent)

Negations such as "no chest pain" are handled. A positive emergency flag forces `urgency: "emergency"` and puts **Call 108 or 112 now** at the top of the next steps.

### 2. The local engine always runs

`server/src/services/triage/localTriage.js` + `knowledgeBase.js` contain a transparent, conservative symptom knowledge base. It is used in demo mode and as the baseline for AI results. It never names a medicine or dose.

### 3. AI output is constrained and scrubbed

- Zod schema: no `prescription`, `medicines`, `dose` or `treatment` fields exist.
- `server/src/services/triage/safety.js` replaces text containing dose patterns, common medicine names, or "take/start/stop ... tablet" instructions.
- `mergeAiWithLocal` only raises urgency (never lowers it), keeps local red flags, and preserves emergency next steps.

### 4. Report values are reading aids, not interpretations

`server/src/services/triage/reportHighlights.js` extracts common values (hemoglobin, HbA1c, fasting glucose, platelets, WBC, creatinine, TSH, lipids, vitamin D, B12, blood pressure, SpO2, temperature). Every note says the range is a commonly used adult range and that lab ranges, age and sex matter. Only urgent/emergency values raise the consultation urgency; routine findings are shown but do not alarm.

### 5. Prescription is explicitly absent

The result page has a **"No prescription is generated here"** card explaining that only a registered medical practitioner who has examined the person can prescribe. This is intentional, not an unfinished feature.

### 6. Data isolation

Every report and consultation query is scoped to `req.user._id`. A second user gets `404` for another user's records (covered by API tests).

---

## Data model

| Collection | Key fields |
| --- | --- |
| `users` | `name`, `email` (unique, lowercase), `passwordHash` (excluded by default) |
| `patientprofiles` | `user` (unique), `phone`, `dateOfBirth`, `sex`, `bloodGroup`, `heightCm`, `weightKg`, `allergies[]`, `chronicConditions[]`, `currentMedications[]`, `emergencyContact`, `notes` |
| `reports` | `user`, `title`, `category`, `reportDate`, `notes`, `originalName`, `fileMime`, `fileSize`, `fileData` (Buffer, excluded by default), `extractedText`, `extractionStatus`, `extractionNote`, `textTruncated` |
| `consultations` | `user`, `symptoms`, `duration`, `severity`, `reportIds[]`, `includeHistory`, `result` (embedded triage result) |

`result` contains: `summary`, `urgency`, `urgencyReason`, `possibleConditions[]`, `redFlags[]`, `precautions[]`, `suggestedTests[]`, `doctorQuestions[]`, `careNextSteps[]`, `reportHighlights[]`, `recommendedSpecialist`, `disclaimer`, `aiStatus`, `aiNotice`.

File bytes are stored in the report document (capped by `MAX_FILE_MB`, default 10 MB). This keeps the deployment to one database. For large-scale production, move `fileData` to S3/Cloudflare R2 and store only the object key.

---

## API reference

All endpoints are under `/api`. Except for register/login/health, send `Authorization: Bearer <token>`.

### Auth

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | `{ name, email, password }` | `201 { token, user }` |
| `POST` | `/auth/login` | `{ email, password }` | `{ token, user }` |
| `GET` | `/auth/me` | — | `{ user }` |

Password rules: at least 8 characters, one letter and one number. Emails are lowercased. Login errors are generic.

### Profile

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| `GET` | `/profile` | — | `{ profile, account }` |
| `PUT` | `/profile` | profile fields (arrays may be arrays or comma-separated strings) | `{ profile, account }` |

### Reports

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| `POST` | `/reports` | `multipart/form-data`: `file`, `title?`, `category?`, `reportDate?`, `notes?` | `201 { report }` |
| `GET` | `/reports` | — | `{ reports }` (no file bytes or full text) |
| `GET` | `/reports/:id` | — | `{ report }` including `extractedText` |
| `GET` | `/reports/:id/file` | — | original file bytes |
| `PATCH` | `/reports/:id` | `{ title?, category?, reportDate?, notes? }` | `{ report }` |
| `DELETE` | `/reports/:id` | — | `204` |

Accepted types: PDF, DOCX, TXT, CSV, PNG, JPEG, WebP. Text-based PDFs/DOCX/TXT/CSV are read directly. Images use Tesseract OCR (English). A scanned PDF or unreadable image becomes `extractionStatus: "needs_text"`; adding notes then makes those notes the report's text.

### Consultations

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| `POST` | `/consultations` | `{ symptoms, duration?, severity?, reportIds?, includeHistory? }` | `201 { consultation }` |
| `GET` | `/consultations?limit=20` | — | `{ consultations }` |
| `GET` | `/consultations/:id` | — | `{ consultation }` |
| `DELETE` | `/consultations/:id` | — | `204` |

- `duration`: `today`, `1_3_days`, `4_7_days`, `1_4_weeks`, `over_month`, `not_sure`.
- `severity`: 1–10.
- `reportIds`: if omitted, the three most recent reports are used; if `[]`, none are used. Up to five are used in the prompt.
- `includeHistory` (default `true`): includes the last five consultations in the triage context.

### Providers

| Method | Path | Query | Returns |
| --- | --- | --- | --- |
| `GET` | `/providers/nearby` | `lat`, `lng`, `radius?` (1000–10000), `type?` (`all/hospital/pharmacy/clinic/doctor`), `specialty?` | `{ places, source, notice, searchLinks, specialty, radiusMeters }` |

### Health

`GET /health` → `{ status: "ok", service: "medime-api", version, ai: "demo" | "configured", time }`.

---

## Project structure

```
medime/
├── client/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── api/client.js            fetch wrapper, token, upload/download
│   │   ├── components/              Logo, UrgencyBadge, Modal, AppLayout, …
│   │   ├── context/                 AuthContext, ToastContext
│   │   ├── pages/                   Landing, Auth, Dashboard, Consult, Result,
│   │   │                            History, Reports, Nearby, Profile, 404
│   │   ├── utils/format.js
│   │   ├── config.js                labels, build stamp, options
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css               design system + responsive + print styles
│   ├── index.html
│   ├── vite.config.js
│   └── .env.example
├── server/
│   ├── src/
│   │   ├── config/                  env.js, db.js
│   │   ├── models/                  User, PatientProfile, Report, Consultation
│   │   ├── middleware/              auth, error, rateLimit
│   │   ├── routes/                  auth, profile, reports, consultations, providers
│   │   ├── services/
│   │   │   ├── ai/                  openaiClient, triagePrompt, aiTriage
│   │   │   ├── reports/             extractText (PDF/DOCX/TXT/OCR)
│   │   │   ├── providers/           nearby (Google Places / Overpass / links)
│   │   │   ├── triage/              redFlags, knowledgeBase, localTriage,
│   │   │   │                        reportHighlights, safety
│   │   │   └── context.js           profile + reports + history loader
│   │   ├── app.js
│   │   ├── index.js
│   │   └── seed.js
│   ├── tests/                       triage, safety, ai, providers, api
│   └── .env.example
├── render.yaml
├── package.json                     npm workspaces + dev/build/start/test/seed
└── README.md
```

---

## Testing

```bash
npm test
```

The suite currently has **37 tests** across five files:

- `triage.test.js` — symptom patterns, emergency red flags, negation, self-harm routing, severity escalation, infant fever, history reuse, report highlights, "no medicine names" check.
- `safety.test.js` — AI JSON parsing, medicine/dose scrubbing, urgency merge, fallback messages.
- `ai.test.js` — mocked OpenAI-compatible provider: successful AI path, 429 fallback, scrub of a model that ignores the rules.
- `providers.test.js` — distance calculation, Overpass normalization, link fallback, invalid coordinates.
- `api.test.js` — real Express routes against MongoDB: health, register/login/me, profile, text + PDF report upload, download, notes update, consultations (normal, emergency, self-harm, history), ownership isolation, deletion, nearby search.

The API tests connect to `mongodb://127.0.0.1:27017/medime_test` and **drop that database** before/after the run. Start a local MongoDB (or point `MONGODB_URI` at a disposable test database) before running `npm test`. The tests set `NODE_ENV=test`, disable rate limiting, and run with `--test-concurrency=1`.

### Frontend checks

```bash
npm run build
```

The Vite production build is the compile check. During development the app was also exercised in headless Chromium at 1440×1000 and 390×844: landing → login → dashboard → history → consultation result → reports modal → new consultation → profile → nearby fallback → mocked nearby places. No console errors and no horizontal overflow at either viewport.

---

## Deployment

### Single service (recommended)

1. Create a MongoDB Atlas cluster and allow your host's IP (or `0.0.0.0/0` for a demo).
2. Deploy this repository to Render/Railway/a VPS.
3. Build: `npm install && npm run build`
4. Start: `npm start`
5. Set environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (your public URL), and optionally `OPENAI_API_KEY`, `OPENAI_MODEL`, `GOOGLE_MAPS_API_KEY`.
6. Health check: `/api/health`.

`render.yaml` is included as a starting blueprint.

### Split frontend/backend

- Deploy `server/` as the API; set `CLIENT_ORIGIN` to the frontend origin.
- Deploy `client/` to Netlify/Vercel/Cloudflare Pages with `VITE_API_URL=https://your-api.example.com/api`.
- Because auth uses Bearer tokens in `localStorage` (not cookies), cross-origin API calls work without credentialed CORS.

### Production checklist

- [ ] Strong `JWT_SECRET`; rotate if leaked.
- [ ] MongoDB Atlas user with least privilege; IP allowlist.
- [ ] HTTPS everywhere (required for browser geolocation).
- [ ] Review `triagePrompt.js`, `redFlags.js`, `knowledgeBase.js` with a clinician.
- [ ] Add a clinician-review workflow before showing any "prescription" or "treatment" feature.
- [ ] Move report bytes to object storage for scale.
- [ ] Add audit logs, data export/delete, and a privacy policy (India's DPDP Act, 2023).
- [ ] Add monitoring for AI/maps provider errors and latency.

---

## Limitations and next steps

**Current limitations**

- Not a medical device and not a substitute for clinical judgement. AI and rule-based output can be wrong or incomplete.
- No doctor/clinician accounts, appointment booking, payments, teleconsultation or e-prescription. Those need a verified clinician workflow and legal review.
- OCR is English-only and may miss handwritten or low-quality images. Scanned PDFs are not OCR'd (the UI asks for notes instead).
- Nearby listings depend on OpenStreetMap/Google Places coverage and may be incomplete. Call ahead; in an emergency go to the nearest hospital or call 108.
- Report value ranges are commonly used adult ranges, not lab-specific or paediatric ranges.
- The app stores report bytes inside MongoDB for simplicity; large files at scale should use object storage.
- The demo account password is public by design. Do not seed it on a public production deployment.

**Good next steps**

- Clinician role + verification + review queue for AI summaries.
- Appointment booking / teleconsultation integration.
- Multilingual UI (Hindi and other Indian languages) and voice input.
- Lab-specific reference ranges and trend charts across reports.
- Object storage (S3/R2) and signed URLs.
- Push/email reminders for follow-ups and medicine adherence (prescribed by a doctor).
- Audit logs and patient data export/delete.
- Load testing and observability (OpenTelemetry, Sentry).

---

## License

MIT — use it, change it, and please keep the safety boundary intact.

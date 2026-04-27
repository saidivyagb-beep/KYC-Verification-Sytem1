<<<<<<< HEAD
# KYC Verification System

End-to-end KYC onboarding system with:
- **Backend:** Django + Django REST Framework
- **Frontend:** React + Tailwind (Vite)
- **Database:** SQLite

## Features
- Signup/login with role-based users (`merchant`, `reviewer`)
- Merchant KYC draft + submit flow
- Centralized KYC state machine with strict transitions
- Reviewer queue (submitted only, oldest first, SLA `at_risk`)
- Reviewer metrics (queue count, avg time in queue, 7-day approval rate)
- File upload validation (PDF/JPG/PNG, max 5MB)
- Notification log on every state change
- Role-based access control:
  - merchant can access only own submissions
  - reviewer can access all submissions
- Test for illegal state transition

## Project Structure
```text
backend/
  config/
  kyc/
    management/commands/seed_demo_data.py
    models.py
    state_machine.py
    serializers.py
    views.py
    permissions.py
    validators.py
    tests.py
  EXPLAINER.md
  manage.py
  requirements.txt

frontend/
  src/
    components/
      AuthPanel.jsx
      MerchantKYCForm.jsx
      ReviewerDashboard.jsx
    App.jsx
    api.js
  package.json
  vite.config.js
  tailwind.config.js
```

## Local Setup

### 1) Backend
```bash
cd backend
python -m venv venv
```

Windows:
```bash
venv\Scripts\activate
```

Linux/macOS:
```bash
source venv/bin/activate
```

Install + migrate:
```bash
pip install -r requirements.txt
python manage.py migrate
```

Run backend:
```bash
python manage.py runserver
```

### 2) Frontend
```bash
cd ../frontend
npm install
npm run dev
```

Open: `http://localhost:5173` (or the Vite port shown in terminal).

## Seed Demo Data (Interview Requirement)
Command:
```bash
cd backend
python manage.py seed_demo_data
```

This creates:
- `reviewer_demo` (role: reviewer)
- `merchant_draft` (role: merchant) with one **draft** submission
- `merchant_under_review` (role: merchant) with one **under_review** submission

Default passwords:
- reviewer: `Reviewer@12345`
- merchants: `Merchant@12345`

The command is **idempotent** for these seed users (safe to run multiple times).

## Run Tests
```bash
cd backend
python manage.py test
```

Includes:
- illegal transition test (`draft -> approved` returns HTTP 400)

## Important API Endpoints (`/api/v1/`)
- `POST /auth/signup/`
- `POST /auth/login/`
- `GET/POST /submissions/`
- `PATCH /submissions/{id}/`
- `POST /submissions/{id}/submit/`
- `POST /submissions/{id}/start-review/`
- `POST /submissions/{id}/approve/`
- `POST /submissions/{id}/reject/` (requires reason)
- `POST /submissions/{id}/request-more-info/` (requires reason)
- `GET /reviewer/dashboard/`
- `GET /reviewer/metrics/`

## Deploy (Render, Free Tier)
This repo includes a one-service Render blueprint in `render.yaml`.

### Steps
1. Push this repo to GitHub.
2. In Render dashboard:
   - **New +** -> **Blueprint**
   - Connect your GitHub repo
   - Render auto-detects `render.yaml`
3. Click **Apply** to deploy.
4. Open the generated Render URL after deployment completes.

### What build does automatically
- builds React frontend into `backend/frontend_dist`
- installs Python dependencies
- runs migrations
- collects static files
- runs `python manage.py seed_demo_data`

The live app will be seeded and ready on first boot.

## GitHub Push (Quick Commands)
```bash
git init
git add .
git commit -m "KYC onboarding system with state machine, reviewer dashboard, seed data, and deployment config"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

## Notes
- Full technical explanation is in [backend/EXPLAINER.md](backend/EXPLAINER.md).
- SQLite + local media storage are used for simplicity and evaluation.
=======
# KYC-Verification-Sytem
>>>>>>> 1b5d7c4ded6eaca9cc717ef867bb3d6a32ac64ab

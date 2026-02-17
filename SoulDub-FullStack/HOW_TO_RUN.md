# JusDub — How to Run (Complete Guide)

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| **Node.js** | ≥ 18 | [nodejs.org](https://nodejs.org) |
| **Python** | ≥ 3.10 | [python.org](https://python.org) |
| **Git** | ≥ 2.30 | [git-scm.com](https://git-scm.com) |
| **Google Cloud CLI** | Latest | [cloud.google.com/sdk](https://cloud.google.com/sdk/docs/install) |
| **FFmpeg** | Latest | [ffmpeg.org](https://ffmpeg.org/download.html) — must be in PATH |

---

## 1. Clone the Repository

```bash
git clone https://github.com/SREESAIARJUN/JusDub-Production.git
cd JusDub-Production
```

---

## 2. GCP / Firebase Setup (One Time)

### 2.1 Create a GCP Project
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or use existing)
3. Note your **Project ID** (e.g., `bubbly-lore-480912-s0`)

### 2.2 Enable Firebase
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Click "Add project" → select your GCP project
3. Enable **Authentication** → Sign-in method → **Google** (enable it)
4. Enable **Cloud Firestore** → Create database → Start in **production mode**
5. Enable **Cloud Storage** (for file uploads)

### 2.3 Get Firebase Web App Config
1. Firebase Console → Project Settings → General → "Your apps" → Add Web App
2. Copy the config object — you'll need: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`

### 2.4 Create a Cloud Storage Bucket (for processed files)
```bash
# In Google Cloud Console or via CLI:
gsutil mb -p YOUR_PROJECT_ID gs://YOUR_PROJECT_ID-jusdub-storage
```

### 2.5 Authenticate Locally with GCP
```bash
# Login to your Google account
gcloud auth login

# Set Application Default Credentials (REQUIRED for backend Firebase Admin SDK)
gcloud auth application-default login

# Set the project
gcloud config set project YOUR_PROJECT_ID
```

> **⚠️ CRITICAL:** The backend uses Application Default Credentials (ADC), NOT a service account JSON file. 
> You must run `gcloud auth application-default login` for the backend to connect to Firebase/Firestore.

### 2.6 Get Modal Tokens (for AI TTS Processing)
1. Go to [modal.com](https://modal.com) → Sign up / Log in
2. Go to Settings → API Tokens → Create new token
3. Note the `Token ID` and `Token Secret`

---

## 3. Environment Variables

### 3.1 Backend — `backend/.env`

Copy the template and fill in your values:

```bash
cp backend/.env.example backend/.env
```

Then edit `backend/.env`:

```env
# API Keys
GEMINI_API_KEY=your_gemini_api_key_here

# Modal (GPU TTS Processing)
MODAL_TOKEN_ID=your_modal_token_id
MODAL_TOKEN_SECRET=your_modal_token_secret

# Server
HOST=0.0.0.0
PORT=8000
RELOAD=true

# CORS (add your production domain if deploying)
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:8080,http://127.0.0.1:8080,http://127.0.0.1:3000,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175

# Upload/Output
MAX_UPLOAD_SIZE=500000000
UPLOAD_DIR=./uploads
OUTPUT_DIR=./outputs

# GCP / Firebase (REQUIRED — use YOUR project values)
GOOGLE_CLOUD_PROJECT=your-project-id
FIREBASE_STORAGE_BUCKET=your-project-id-jusdub-storage
```

### 3.2 Frontend — `soul-ai-studio/.env`

Copy the template and fill in your Firebase config:

```bash
cp soul-ai-studio/.env.example soul-ai-studio/.env
```

Then edit `soul-ai-studio/.env`:

```env
# Firebase Config (from Firebase Console → Project Settings → Web App)
VITE_FIREBASE_API_KEY=AIzaSy...your_key
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123

# Backend API URL (local dev)
VITE_API_URL=http://localhost:8000
```

---

## 4. Install Dependencies

### 4.1 Backend (Python)

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate it
# Windows:
.\venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

cd ..
```

### 4.2 Frontend (Node.js)

```bash
cd soul-ai-studio

# Install packages
npm install

cd ..
```

---

## 5. Run the Application

### 5.1 Start Backend (Terminal 1)

```bash
cd backend

# Activate venv (if not already)
# Windows:
.\venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Run the FastAPI server
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The backend will be available at: **http://localhost:8000**  
API docs at: **http://localhost:8000/docs**

### 5.2 Start Frontend (Terminal 2)

```bash
cd soul-ai-studio

# Run Vite dev server
npm run dev
```

The frontend will be available at: **http://localhost:5173** (or next available port)

---

## 6. Verify Everything Works

| Check | How | Expected |
|-------|-----|----------|
| Backend running | Visit `http://localhost:8000/docs` | FastAPI Swagger UI |
| Frontend running | Visit `http://localhost:5173` | JusDub landing page |
| Google Login | Click "Sign In" → Google | Redirects to dashboard |
| Firebase connected | Check browser console | No Firebase errors |
| API connection | Login and check Network tab | `POST /api/auth/sync` returns 200 |

---

## 7. Project Structure

```
JusDub-Production/
├── backend/                    # FastAPI Python backend
│   ├── app/
│   │   ├── main.py            # FastAPI app entry point
│   │   ├── api.py             # Waitlist & misc API routes
│   │   ├── config.py          # Pydantic settings (reads .env)
│   │   ├── processor.py       # Audio/video processing pipeline
│   │   ├── models.py          # Data models
│   │   ├── system_prompt.py   # AI system prompts
│   │   ├── routers/
│   │   │   ├── auth.py        # Auth routes (sync, accept-terms, API keys)
│   │   │   └── payment.py     # Payment routes
│   │   └── services/
│   │       └── firebase.py    # Firebase Admin SDK init
│   ├── requirements.txt       # Python dependencies
│   ├── .env                   # ← YOUR backend env vars (not committed)
│   └── .env.example           # Template
│
├── soul-ai-studio/            # React + Vite frontend
│   ├── src/
│   │   ├── App.tsx            # Main app with routing
│   │   ├── pages/             # All page components
│   │   │   ├── Index.tsx      # Landing page
│   │   │   ├── Login.tsx      # Google sign-in
│   │   │   ├── Signup.tsx     # Sign-up page
│   │   │   ├── Studio.tsx     # Dubbing studio (main feature)
│   │   │   ├── Dashboard.tsx  # User dashboard
│   │   │   ├── Billing.tsx    # Billing & plans
│   │   │   ├── Pricing.tsx    # Pricing page
│   │   │   ├── Waitlist.tsx   # Waitlist form
│   │   │   ├── Privacy.tsx    # Privacy policy
│   │   │   ├── Terms.tsx      # Terms & conditions
│   │   │   └── ...            # Other pages
│   │   ├── components/        # Reusable components
│   │   │   ├── Navbar.tsx     # Navigation bar
│   │   │   ├── ConsentModal.tsx  # Legal consent modal (post-login)
│   │   │   ├── ShowcaseSection.tsx  # Demo videos section
│   │   │   └── ...
│   │   ├── contexts/
│   │   │   └── AuthContext.tsx # Auth state management
│   │   ├── services/
│   │   │   └── api.ts         # Backend API client
│   │   └── lib/
│   │       └── firebase.ts    # Firebase client init
│   ├── .env                   # ← YOUR frontend env vars (not committed)
│   ├── .env.example           # Template
│   └── package.json           # Node dependencies
│
├── .gitignore
├── docker-compose.yml         # Docker setup (optional)
├── firestore.rules            # Firestore security rules
└── README.md
```

---

## 8. Common Issues

### "Firebase Admin SDK failed to initialize"
→ Run `gcloud auth application-default login` and ensure `GOOGLE_CLOUD_PROJECT` in `backend/.env` is correct.

### "CORS error" in browser
→ Check that `ALLOWED_ORIGINS` in `backend/.env` includes the exact URL your frontend runs on (e.g., `http://localhost:5173`).

### "Cannot find module 'framer-motion'" (IDE lint errors)
→ These are IDE type-resolution issues. Run `npm install` in `soul-ai-studio/` and restart your editor. The app runs fine.

### "Google Sign-In popup blocked or fails"
→ In Firebase Console → Authentication → Settings → Authorized domains, add `localhost`.

### FFmpeg not found
→ Install FFmpeg and ensure it's in your system PATH. Test with `ffmpeg -version`.

---

## 9. Deployment (Cloud Run)

For production deployment to Google Cloud Run, see `DEPLOYMENT.md` in the repo root.

Quick summary:
1. Build frontend: `cd soul-ai-studio && npm run build`
2. Dockerize: Use the provided `docker-compose.yml`
3. Deploy: `gcloud run deploy jusdub --source . --region=us-central1`
4. Set env vars in Cloud Run console or via `--set-env-vars`

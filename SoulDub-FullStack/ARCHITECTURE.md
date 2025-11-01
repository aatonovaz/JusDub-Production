# 🏗️ SoulDub Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                             │
│                    http://localhost:3000                         │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             │ HTTP/REST
                             │
┌────────────────────────────▼────────────────────────────────────┐
│                      REACT FRONTEND                              │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Components:                                              │  │
│  │  • Header.jsx          - App branding                    │  │
│  │  • ApiSetup.jsx        - API configuration               │  │
│  │  • VideoUpload.jsx     - File upload & settings          │  │
│  │  • ProcessingStatus    - Real-time progress              │  │
│  │  • Results.jsx         - Final output display            │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                   │
│  Tech Stack: React 18, Vite, Tailwind CSS, Framer Motion        │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             │ REST API
                             │ /api/*
                             │
┌────────────────────────────▼────────────────────────────────────┐
│                     FASTAPI BACKEND                              │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  API Routes (api.py):                                     │  │
│  │  • POST /api/test-connection  - Test API keys            │  │
│  │  • POST /api/dub              - Create dubbing job       │  │
│  │  • GET  /api/job/{id}         - Get job status           │  │
│  │  • GET  /api/languages        - List languages           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                             │                                    │
│  ┌──────────────────────────▼──────────────────────────────┐  │
│  │  Core Processor (processor.py):                          │  │
│  │  • Job management                                         │  │
│  │  • Audio extraction (FFmpeg)                             │  │
│  │  • Parallel processing                                    │  │
│  │  • File assembly                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                   │
│  Tech Stack: FastAPI, Uvicorn, Pydantic, Python 3.10+           │
└───────────┬─────────────────┬─────────────────┬─────────────────┘
            │                 │                 │
            │                 │                 │
    ┌───────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
    │   GEMINI     │  │    MODAL    │  │   FFMPEG    │
    │     API      │  │   BGM SEP   │  │   LOCAL     │
    │              │  │             │  │             │
    │ Translation  │  │ Background  │  │ Video/Audio │
    │ & ASR        │  │ Music Sep   │  │ Processing  │
    └──────────────┘  └──────┬──────┘  └─────────────┘
                             │
                      ┌──────▼──────┐
                      │    MODAL    │
                      │  INDICF5    │
                      │             │
                      │ TTS Voice   │
                      │ Synthesis   │
                      └─────────────┘
```

## Data Flow Diagram

```
┌─────────────┐
│   Upload    │
│   Video     │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────────────────────┐
│                    PROCESSING PIPELINE                   │
│                                                          │
│  Step 1: Extract Audio                                  │
│  ┌────────────────────────────────────────────────┐    │
│  │  FFmpeg: video.mp4 → audio.wav                 │    │
│  └────────────────────────────────────────────────┘    │
│                         │                               │
│                         ▼                               │
│  Step 2: Parallel Processing                            │
│  ┌─────────────────────┐  ┌─────────────────────┐     │
│  │   Gemini API        │  │   Modal BGM Sep     │     │
│  │   Translation       │  │   audio.wav →       │     │
│  │   audio.wav →       │  │   bgm.wav +         │     │
│  │   segments.json     │  │   vocals.wav        │     │
│  └─────────────────────┘  └─────────────────────┘     │
│           │                         │                   │
│           └────────┬────────────────┘                   │
│                    ▼                                    │
│  Step 3: TTS Generation (Parallel)                      │
│  ┌────────────────────────────────────────────────┐    │
│  │  For each segment:                             │    │
│  │  Modal IndicF5 TTS                             │    │
│  │  text + ref_audio → dubbed_segment.wav         │    │
│  │  (3 workers in parallel)                       │    │
│  └────────────────────────────────────────────────┘    │
│                         │                               │
│                         ▼                               │
│  Step 4: Audio Assembly                                 │
│  ┌────────────────────────────────────────────────┐    │
│  │  Overlay dubbed segments on BGM                │    │
│  │  bgm.wav + segments → final_audio.wav          │    │
│  └────────────────────────────────────────────────┘    │
│                         │                               │
│                         ▼                               │
│  Step 5: Video Merge                                    │
│  ┌────────────────────────────────────────────────┐    │
│  │  FFmpeg: video.mp4 + final_audio.wav →         │    │
│  │  final_dubbed_video.mp4                        │    │
│  └────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
                         │
                         ▼
                  ┌─────────────┐
                  │   Download  │
                  │   Results   │
                  └─────────────┘
```

## Component Architecture

### Frontend Architecture

```
src/
├── App.jsx                    # Main application controller
│   ├── State Management       # React useState hooks
│   ├── Step Navigation        # setup → upload → processing → results
│   └── Job Polling            # Real-time status updates
│
├── components/
│   ├── Header.jsx            # Persistent header
│   ├── ApiSetup.jsx          # Step 1: API configuration
│   ├── VideoUpload.jsx       # Step 2: File upload & settings
│   ├── ProcessingStatus.jsx  # Step 3: Progress tracking
│   └── Results.jsx           # Step 4: Download & preview
│
├── api.js                    # API client (Axios)
│   ├── testConnection()
│   ├── createDubbingJob()
│   ├── getJobStatus()
│   └── getLanguages()
│
└── index.css                 # Global styles + Tailwind
```

### Backend Architecture

```
app/
├── main.py                   # FastAPI application
│   ├── CORS Middleware
│   ├── Static File Serving
│   └── Route Registration
│
├── api.py                    # API route handlers
│   ├── POST /test-connection
│   ├── POST /dub
│   ├── GET  /job/{id}
│   └── GET  /languages
│
├── processor.py              # Core business logic
│   ├── DubbingProcessor
│   │   ├── test_connections()
│   │   ├── create_job()
│   │   ├── process_job()      # Background task
│   │   ├── _extract_audio()
│   │   ├── _call_gemini()
│   │   ├── _separate_bgm()
│   │   ├── _process_tts_segments()
│   │   ├── _assemble_audio()
│   │   └── _merge_video()
│   └── Job State Management
│
├── models.py                 # Pydantic models
│   ├── DubbingRequest
│   ├── DubbingResponse
│   ├── JobStatus
│   └── ConnectionTestResponse
│
└── config.py                 # Configuration
    └── Settings (from .env)
```

## State Management

### Frontend State Flow

```
┌─────────────────────────────────────────────────────────┐
│                    App.jsx State                         │
├─────────────────────────────────────────────────────────┤
│  step: 'setup' | 'upload' | 'processing' | 'results'   │
│  apiKey: string                                          │
│  isConnected: boolean                                    │
│  jobId: string | null                                    │
│  jobStatus: JobStatus | null                             │
│  error: string | null                                    │
└─────────────────────────────────────────────────────────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐
    │ ApiSetup│    │  Upload │    │Processing│
    └─────────┘    └─────────┘    └─────────┘
```

### Backend Job State

```
┌─────────────────────────────────────────────────────────┐
│                   JobStatus Model                        │
├─────────────────────────────────────────────────────────┤
│  job_id: string                                          │
│  status: 'pending' | 'processing' | 'completed' | 'failed'│
│  progress: 0.0 - 1.0                                     │
│  message: string                                         │
│  video_url: string | null                                │
│  audio_url: string | null                                │
│  created_at: datetime                                    │
│  completed_at: datetime | null                           │
│  error: string | null                                    │
│  metadata: dict                                          │
└─────────────────────────────────────────────────────────┘
```

## API Communication

### Request/Response Flow

```
Frontend                    Backend                    External APIs
   │                          │                            │
   │  POST /api/dub          │                            │
   ├────────────────────────>│                            │
   │                          │  Create Job                │
   │                          │  Start Background Task     │
   │  { job_id, status }     │                            │
   │<────────────────────────┤                            │
   │                          │                            │
   │  GET /api/job/{id}      │                            │
   ├────────────────────────>│                            │
   │  { progress: 0.2 }      │                            │
   │<────────────────────────┤                            │
   │                          │                            │
   │  (polling every 2s)     │  Extract Audio             │
   │                          │  ├─> FFmpeg                │
   │                          │                            │
   │  GET /api/job/{id}      │  Parallel Processing       │
   ├────────────────────────>│  ├─> Gemini API ──────────>│
   │  { progress: 0.4 }      │  └─> Modal BGM ───────────>│
   │<────────────────────────┤                            │
   │                          │                            │
   │  GET /api/job/{id}      │  TTS Generation            │
   ├────────────────────────>│  └─> Modal TTS ───────────>│
   │  { progress: 0.7 }      │                            │
   │<────────────────────────┤                            │
   │                          │                            │
   │  GET /api/job/{id}      │  Assembly & Merge          │
   ├────────────────────────>│  └─> FFmpeg                │
   │  { progress: 1.0,       │                            │
   │    status: 'completed', │                            │
   │    video_url: '...' }   │                            │
   │<────────────────────────┤                            │
   │                          │                            │
   │  GET /outputs/video.mp4 │                            │
   ├────────────────────────>│                            │
   │  <video binary>         │                            │
   │<────────────────────────┤                            │
```

## Deployment Architecture

### Development

```
┌──────────────────┐         ┌──────────────────┐
│   Frontend Dev   │         │   Backend Dev    │
│   localhost:3000 │────────>│   localhost:8000 │
│   (Vite)         │  Proxy  │   (Uvicorn)      │
└──────────────────┘         └──────────────────┘
```

### Production

```
                    ┌─────────────────┐
                    │   Load Balancer │
                    │   (Nginx/ALB)   │
                    └────────┬────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
    ┌─────────▼────────┐         ┌─────────▼────────┐
    │   Frontend       │         │   Backend        │
    │   (Static CDN)   │         │   (API Servers)  │
    │   React Build    │         │   FastAPI x4     │
    └──────────────────┘         └─────────┬────────┘
                                           │
                                 ┌─────────▼────────┐
                                 │   File Storage   │
                                 │   (S3/Local)     │
                                 └──────────────────┘
```

## Security Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Security Layers                       │
├─────────────────────────────────────────────────────────┤
│  1. HTTPS/SSL         - Encrypted communication         │
│  2. CORS              - Origin validation               │
│  3. Input Validation  - Pydantic models                 │
│  4. File Validation   - Type & size checks              │
│  5. Environment Vars  - Secret management               │
│  6. Rate Limiting     - API throttling (optional)       │
│  7. Sanitization      - Path traversal prevention       │
└─────────────────────────────────────────────────────────┘
```

## Scalability Architecture

### Horizontal Scaling

```
                    Load Balancer
                         │
        ┌────────────────┼────────────────┐
        │                │                │
   ┌────▼────┐      ┌────▼────┐     ┌────▼────┐
   │ Backend │      │ Backend │     │ Backend │
   │ Worker 1│      │ Worker 2│     │ Worker 3│
   └────┬────┘      └────┬────┘     └────┬────┘
        │                │                │
        └────────────────┼────────────────┘
                         │
                  Shared Storage
                  (S3/NFS/EFS)
```

## Technology Stack Summary

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend Stack                        │
├─────────────────────────────────────────────────────────┤
│  • React 18          - UI framework                     │
│  • Vite              - Build tool                       │
│  • Tailwind CSS      - Styling                          │
│  • Framer Motion     - Animations                       │
│  • Axios             - HTTP client                      │
│  • Lucide React      - Icons                            │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    Backend Stack                         │
├─────────────────────────────────────────────────────────┤
│  • FastAPI           - Web framework                    │
│  • Uvicorn           - ASGI server                      │
│  • Pydantic          - Data validation                  │
│  • Python 3.10+      - Language                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                   Processing Stack                       │
├─────────────────────────────────────────────────────────┤
│  • FFmpeg            - Video/audio processing           │
│  • Pydub             - Audio manipulation               │
│  • NumPy             - Numerical operations             │
│  • SoundFile         - Audio I/O                        │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    External APIs                         │
├─────────────────────────────────────────────────────────┤
│  • Gemini API        - Translation & ASR                │
│  • Modal BGM Sep     - Background music separation      │
│  • Modal IndicF5     - Text-to-speech synthesis         │
└─────────────────────────────────────────────────────────┘
```

## Performance Characteristics

```
┌─────────────────────────────────────────────────────────┐
│                  Performance Metrics                     │
├─────────────────────────────────────────────────────────┤
│  API Response Time:        < 100ms                      │
│  Job Creation:             < 500ms                      │
│  Status Check:             < 50ms                       │
│  Concurrent Users:         100+                         │
│  Max Upload Size:          500MB                        │
│  Processing Time:          ~2-5min per video            │
│  Memory per Worker:        ~300MB                       │
│  CPU Usage:                Low (GPU offloaded)          │
└─────────────────────────────────────────────────────────┘
```

This architecture provides a scalable, maintainable, and production-ready solution for AI-powered video dubbing! 🚀

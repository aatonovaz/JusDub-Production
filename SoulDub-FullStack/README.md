# SoulDub - AI Video Dubbing Full-Stack Application

> **Internal Project - AatonovaZ Technologies**

> **Transform videos into any language while preserving the original voice characteristics**

Ultra-modern full-stack application for AI-powered video dubbing with voice preservation, BGM separation, and Human-in-the-Loop translation review.

**Developed by:** AatonovaZ Technologies  
**Project Type:** Internal Production Application  
**Status:** Production-Ready  

> **⚠️ CONFIDENTIAL:** This is proprietary software. See [AATONOVAZ_INTERNAL.md](./AATONOVAZ_INTERNAL.md) and [LICENSE.md](./LICENSE.md) for details.

## ✨ Key Features

- 🎨 **Modern React UI** - Glass-morphism design with dark/light themes
- ⚡ **6-7x Faster Processing** - Optimized parallel TTS (20 workers)
- 🎵 **Professional Audio Quality** - Advanced normalization and mixing
- 🔄 **HITL Translation Review** - Edit translations before dubbing
- 🐳 **Docker Ready** - Deploy anywhere with one command
- 📊 **Real-time Progress** - Live updates during processing
- 🌍 **11 Indian Languages** - Multiple dialects supported

## 📚 Documentation

| Document | Description |
|----------|-------------|
| **[DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md)** | 📑 Complete documentation index |
| **[QUICKSTART.md](./QUICKSTART.md)** | ⚡ Get started in 5 minutes |
| **[GETTING_STARTED.md](./GETTING_STARTED.md)** | 📖 Detailed setup guide |
| **[PROJECT_JOURNEY.md](./PROJECT_JOURNEY.md)** | 🚀 Complete development story |
| **[TECHNICAL_REPORT.md](./TECHNICAL_REPORT.md)** | 🔧 Technical specifications |
| **[FINAL_SUMMARY.md](./FINAL_SUMMARY.md)** | ✅ Project completion report |
| **[REPOSITORY_STRUCTURE.md](./REPOSITORY_STRUCTURE.md)** | 📁 File organization guide |
| **[DOCKER_GUIDE.md](./DOCKER_GUIDE.md)** | 🐳 Docker deployment |
| **[NETWORK_TROUBLESHOOTING.md](./NETWORK_TROUBLESHOOTING.md)** | 🔧 Fix connection issues |

## 📋 Prerequisites

1. **Python 3.10+**
2. **Node.js 18+**
3. **FFmpeg** installed on your system
4. **Modal Account** with deployed apps:
   - `bgm-separator-app`
   - `indicf5-official`
5. **Gemini API Key**

## 🛠️ Installation

### Backend Setup

```bash
cd SoulDub-FullStack/backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Setup environment
cp .env.example .env
# Edit .env and add your API keys

# Create directories
mkdir uploads outputs

# Run server
python -m app.main
```

Backend will run on `http://localhost:8000`

### Frontend Setup

```bash
cd SoulDub-FullStack/frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

Frontend will run on `http://localhost:3000`

## 🔧 Configuration

### Backend (.env)

```env
GEMINI_API_KEY=your_gemini_api_key
MODAL_TOKEN_ID=ak-ehkJ8P2XDIzwZ7JKdsopqL
MODAL_TOKEN_SECRET=as-5SmrEU4ZkDeJ8Wf9f9pUzx
HOST=0.0.0.0
PORT=8000
ALLOWED_ORIGINS=http://localhost:3000
```

### Modal Setup

```bash
# Set Modal token
modal token set --token-id ak-ehkJ8P2XDIzwZ7JKdsopqL --token-secret as-5SmrEU4ZkDeJ8Wf9f9pUzx

# Verify deployed apps
modal app list
```

## 📱 Usage

1. **Open the app** at `http://localhost:3000`
2. **Enter your Gemini API key** and connect
3. **Upload a video** file (MP4, AVI, MOV, MKV)
4. **Select target language** and dialect
5. **Toggle BGM preservation** if needed
6. **Click "Start Dubbing"** and wait for processing
7. **Download** your dubbed video and audio

## 🎨 UI Features

- **Glass-morphism design** with backdrop blur
- **Smooth animations** with Framer Motion
- **Real-time progress tracking**
- **Responsive layout** for all devices
- **Dark theme** with gradient backgrounds
- **Interactive components** with hover effects

## 🏗️ Architecture

```
SoulDub-FullStack/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app
│   │   ├── api.py           # API routes
│   │   ├── processor.py     # Core processing logic
│   │   ├── models.py        # Pydantic models
│   │   └── config.py        # Configuration
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── App.jsx          # Main app
│   │   ├── api.js           # API client
│   │   └── index.css        # Styles
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## 🔄 Processing Flow

1. **Upload** → Video saved to uploads/
2. **Extract Audio** → FFmpeg extracts audio track
3. **Parallel Processing**:
   - Gemini translates audio segments
   - Modal separates BGM from vocals
4. **TTS Generation** → Modal IndicF5 generates dubbed audio
5. **Assembly** → Combine BGM + dubbed vocals
6. **Merge** → FFmpeg merges audio with video
7. **Download** → Files available in outputs/

## 🌐 API Endpoints

- `POST /api/test-connection` - Test API connections
- `POST /api/dub` - Create dubbing job
- `GET /api/job/{job_id}` - Get job status
- `GET /api/languages` - Get supported languages
- `GET /outputs/{filename}` - Download output files

## 🎯 Supported Languages

Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese

Each with multiple dialect options!

## 🐛 Troubleshooting

**FFmpeg not found:**
```bash
# Ubuntu/Debian
sudo apt install ffmpeg

# macOS
brew install ffmpeg

# Windows
# Download from https://ffmpeg.org/download.html
```

**Modal connection failed:**
```bash
# Re-authenticate
modal token set --token-id YOUR_ID --token-secret YOUR_SECRET

# Check apps
modal app list
```

**Port already in use:**
```bash
# Change port in .env (backend) or vite.config.js (frontend)
```

## 📦 Production Build

### Frontend
```bash
cd frontend
npm run build
# Serve dist/ folder with nginx or similar
```

### Backend
```bash
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## 🎯 Quick Start

### Option 1: Docker (Recommended)
```bash
# Clone and navigate
cd SoulDub-FullStack

# Configure environment
cp .env.docker .env
# Edit .env and add your GEMINI_API_KEY

# Start with Docker
docker-compose up --build

# Access at http://localhost
```

### Option 2: Manual Setup
```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY
python -m app.main

# Frontend (new terminal)
cd frontend
npm install
npm run dev

# Access at http://localhost:3000
```

See [QUICKSTART.md](./QUICKSTART.md) for detailed instructions.

## 📊 Performance Highlights

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| TTS Processing | 100s | 15s | **85% faster** |
| Parallel Workers | 3 | 20 | **6.7x more** |
| Audio Quality | Poor | Professional | **Fixed distortion** |
| State Persistence | None | Disk-based | **Survives restarts** |

## 🏗️ Architecture

```
Frontend (React + Tailwind) → Backend (FastAPI) → External Services
                                      ↓
                              ┌───────┴────────┐
                              │                │
                         Gemini AI        Modal Cloud
                         Translation      (BGM + TTS)
```

See [TECHNICAL_REPORT.md](./TECHNICAL_REPORT.md) for detailed architecture.

## 🔧 Troubleshooting

### Common Issues

| Issue | Solution | Documentation |
|-------|----------|---------------|
| Gemini API timeout | Check firewall, use VPN | [NETWORK_TROUBLESHOOTING.md](./NETWORK_TROUBLESHOOTING.md) |
| Audio distortion | Already fixed in v1.0 | [PROJECT_JOURNEY.md](./PROJECT_JOURNEY.md#issue-5-audio-distortion) |
| Docker build fails | Check Node/Python versions | [DOCKER_GUIDE.md](./DOCKER_GUIDE.md) |
| Job state lost | Already fixed with persistence | [PROJECT_JOURNEY.md](./PROJECT_JOURNEY.md#phase-8-state-persistence) |

## 🎓 Learning Resources

- **New to the project?** Start with [QUICKSTART.md](./QUICKSTART.md)
- **Want to understand everything?** Read [PROJECT_JOURNEY.md](./PROJECT_JOURNEY.md)
- **Need technical details?** Check [TECHNICAL_REPORT.md](./TECHNICAL_REPORT.md)
- **Deploying to cloud?** See [DOCKER_PLATFORMS.md](./DOCKER_PLATFORMS.md)
- **All documentation:** [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md)

## 🚀 What's New in v1.0

✅ Complete UI/UX transformation from Gradio  
✅ 6-7x faster TTS processing  
✅ Professional audio quality (no distortion)  
✅ HITL translation review mode  
✅ Docker containerization  
✅ State persistence across restarts  
✅ Network resilience with retry logic  
✅ Comprehensive documentation  

## 👥 Internal Development

**Company:** AatonovaZ Technologies  
**Project Type:** Internal Production Application  
**Access:** Restricted to AatonovaZ Technologies personnel

### For AatonovaZ Team Members
1. Follow internal development guidelines
2. Use company Git workflow
3. Test thoroughly before deployment
4. Document all changes
5. Follow security protocols

## 📄 License & Ownership

**Copyright © 2025 AatonovaZ Technologies**  
**All Rights Reserved**

This software is proprietary and confidential. Unauthorized copying, distribution, or use of this software, via any medium, is strictly prohibited.

## 🙏 Technology Stack

- **Google Gemini AI** - Translation engine
- **Modal** - Serverless GPU compute
- **IndicF5** - High-quality Indian language TTS
- **Demucs** - Audio source separation
- **React, FastAPI** - Core frameworks

## 📞 Internal Support

- **Documentation:** [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md)
- **Issues:** Check [PROJECT_JOURNEY.md](./PROJECT_JOURNEY.md) for solved issues
- **Troubleshooting:** [NETWORK_TROUBLESHOOTING.md](./NETWORK_TROUBLESHOOTING.md)
- **Internal Support:** Contact AatonovaZ Technologies DevOps team

---

**Version:** 1.0.0  
**Status:** Production Ready ✅  
**Last Updated:** November 4, 2025  
**Company:** AatonovaZ Technologies  
**Confidential:** Internal Use Only

# 🚀 Getting Started with SoulDub

**CONFIDENTIAL - AatonovaZ Technologies Internal Guide**

Welcome to SoulDub! This guide will help you get up and running quickly.

> **For AatonovaZ Technologies Personnel Only**

## 📋 Prerequisites Checklist

Before you begin, make sure you have:

- [ ] **Python 3.10 or higher** installed
- [ ] **Node.js 18 or higher** installed
- [ ] **FFmpeg** installed and in PATH
- [ ] **Gemini API key** from Google AI Studio
- [ ] **Modal account** with deployed apps
- [ ] **Git** (optional, for cloning)

### Quick Check Commands

```bash
# Check Python
python --version  # Should show 3.10+

# Check Node
node --version    # Should show 18+

# Check FFmpeg
ffmpeg -version   # Should show FFmpeg info

# Check npm
npm --version     # Should show npm version
```

## 🎯 Choose Your Path

### Path 1: Quick Start (5 minutes) ⚡
**Best for:** Testing, first-time users
**Steps:** Automated setup → Test with sample video

### Path 2: Full Setup (15 minutes) 🔧
**Best for:** Development, customization
**Steps:** Manual setup → Configuration → Testing

### Path 3: Docker (10 minutes) 🐳
**Best for:** Production, containerized deployment
**Steps:** Docker setup → Deploy → Test

---

## ⚡ Path 1: Quick Start

### Step 1: Download & Extract
```bash
# If you have the zip file
unzip SoulDub-FullStack.zip
cd SoulDub-FullStack
```

### Step 2: Run Setup Script

**Windows:**
```cmd
setup.bat
```

**Linux/Mac:**
```bash
chmod +x setup.sh
./setup.sh
```

### Step 3: Configure API Key

Edit `backend/.env`:
```env
GEMINI_API_KEY=your_actual_api_key_here
```

### Step 4: Set Modal Token

```bash
modal token set --token-id ak-ehkJ8P2XDIzwZ7JKdsopqL --token-secret as-5SmrEU4ZkDeJ8Wf9f9pUzx
```

### Step 5: Start the Application

**Terminal 1 - Backend:**
```cmd
start-backend.bat  # Windows
./start-backend.sh # Linux/Mac
```

**Terminal 2 - Frontend:**
```cmd
start-frontend.bat  # Windows
./start-frontend.sh # Linux/Mac
```

### Step 6: Open Browser

Navigate to: `http://localhost:3000`

### Step 7: Test It!

1. Enter your Gemini API key
2. Click "Connect to Services"
3. Upload a short video (< 1 minute recommended for first test)
4. Select language and dialect
5. Click "Start Dubbing"
6. Wait for processing
7. Download your dubbed video!

**🎉 Congratulations! You're up and running!**

---

## 🔧 Path 2: Full Setup

### Step 1: Install Prerequisites

#### Python 3.10+

**Windows:**
- Download from [python.org](https://www.python.org/downloads/)
- Check "Add Python to PATH" during installation

**Linux:**
```bash
sudo apt update
sudo apt install python3.10 python3.10-venv python3-pip
```

**Mac:**
```bash
brew install python@3.10
```

#### Node.js 18+

**Windows:**
- Download from [nodejs.org](https://nodejs.org/)

**Linux:**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs
```

**Mac:**
```bash
brew install node@18
```

#### FFmpeg

**Windows:**
- Download from [ffmpeg.org](https://ffmpeg.org/download.html)
- Extract and add to PATH

**Linux:**
```bash
sudo apt install ffmpeg
```

**Mac:**
```bash
brew install ffmpeg
```

### Step 2: Setup Backend

```bash
cd SoulDub-FullStack/backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create environment file
cp .env.example .env

# Edit .env and add your keys
# Use notepad, vim, nano, or any text editor
notepad .env  # Windows
nano .env     # Linux/Mac
```

**Required .env values:**
```env
GEMINI_API_KEY=your_gemini_api_key
MODAL_TOKEN_ID=ak-ehkJ8P2XDIzwZ7JKdsopqL
MODAL_TOKEN_SECRET=as-5SmrEU4ZkDeJ8Wf9f9pUzx
```

```bash
# Create directories
mkdir uploads outputs
```

### Step 3: Setup Frontend

```bash
cd ../frontend

# Install dependencies
npm install

# Optional: Test build
npm run build
```

### Step 4: Setup Modal

```bash
# Install Modal CLI (if not already installed)
pip install modal

# Set Modal token
modal token set --token-id ak-ehkJ8P2XDIzwZ7JKdsopqL --token-secret as-5SmrEU4ZkDeJ8Wf9f9pUzx

# Verify Modal apps are accessible
modal app list
```

You should see:
- `bgm-separator-app`
- `indicf5-official`

### Step 5: Start Development Servers

**Terminal 1 - Backend:**
```bash
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
python -m app.main
```

You should see:
```
INFO:     Started server process
INFO:     Uvicorn running on http://0.0.0.0:8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

You should see:
```
VITE v5.0.0  ready in 500 ms
➜  Local:   http://localhost:3000/
```

### Step 6: Verify Installation

1. **Backend Health Check:**
   - Open: `http://localhost:8000/health`
   - Should show: `{"status":"healthy"}`

2. **API Documentation:**
   - Open: `http://localhost:8000/api/docs`
   - Should show Swagger UI

3. **Frontend:**
   - Open: `http://localhost:3000`
   - Should show SoulDub interface

### Step 7: First Dubbing Job

1. Enter Gemini API key
2. Click "Connect to Services"
3. Upload a test video
4. Configure settings
5. Start dubbing
6. Monitor progress
7. Download results

**🎉 Full setup complete!**

---

## 🐳 Path 3: Docker Setup

### Step 1: Install Docker

**Windows/Mac:**
- Download Docker Desktop from [docker.com](https://www.docker.com/products/docker-desktop)

**Linux:**
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

### Step 2: Create Docker Files

**Backend Dockerfile** (`backend/Dockerfile`):
```dockerfile
FROM python:3.10-slim

RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/

RUN mkdir -p uploads outputs

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**Frontend Dockerfile** (`frontend/Dockerfile`):
```dockerfile
FROM node:18-alpine as build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
```

**Docker Compose** (`docker-compose.yml`):
```yaml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - MODAL_TOKEN_ID=${MODAL_TOKEN_ID}
      - MODAL_TOKEN_SECRET=${MODAL_TOKEN_SECRET}
    volumes:
      - ./backend/uploads:/app/uploads
      - ./backend/outputs:/app/outputs
    restart: unless-stopped

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped
```

### Step 3: Configure Environment

Create `.env` in root:
```env
GEMINI_API_KEY=your_key_here
MODAL_TOKEN_ID=ak-ehkJ8P2XDIzwZ7JKdsopqL
MODAL_TOKEN_SECRET=as-5SmrEU4ZkDeJ8Wf9f9pUzx
```

### Step 4: Build and Run

```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

### Step 5: Access Application

- Frontend: `http://localhost`
- Backend: `http://localhost:8000`
- API Docs: `http://localhost:8000/api/docs`

**🎉 Docker deployment complete!**

---

## 🔍 Troubleshooting

### Common Issues

#### 1. "Python not found"
```bash
# Windows: Add Python to PATH
# Linux/Mac: Install python3.10
sudo apt install python3.10
```

#### 2. "Node not found"
```bash
# Install Node.js 18+
# Windows: Download from nodejs.org
# Linux: Use package manager
# Mac: brew install node
```

#### 3. "FFmpeg not found"
```bash
# Install FFmpeg
# Windows: Download and add to PATH
# Linux: sudo apt install ffmpeg
# Mac: brew install ffmpeg
```

#### 4. "Modal connection failed"
```bash
# Re-authenticate
modal token set --token-id YOUR_ID --token-secret YOUR_SECRET

# Check apps
modal app list
```

#### 5. "Port already in use"
```bash
# Backend (8000):
# Change PORT in backend/.env

# Frontend (3000):
# Change port in frontend/vite.config.js
```

#### 6. "CORS error"
```bash
# Add your frontend URL to ALLOWED_ORIGINS in backend/.env
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
```

### Getting Help

1. **Check logs:**
   - Backend: Terminal output
   - Frontend: Browser console (F12)

2. **Verify services:**
   - Backend: `http://localhost:8000/health`
   - Frontend: `http://localhost:3000`

3. **Check documentation:**
   - README.md - Full documentation
   - QUICKSTART.md - Quick reference
   - DEPLOYMENT.md - Production setup

---

## 📚 Next Steps

### Learn More
- [ ] Read [README.md](README.md) for full documentation
- [ ] Study [ARCHITECTURE.md](ARCHITECTURE.md) for system design
- [ ] Review [UI_FLOW.md](UI_FLOW.md) for UI details

### Customize
- [ ] Modify colors in `frontend/tailwind.config.js`
- [ ] Add languages in `backend/app/processor.py`
- [ ] Customize UI components in `frontend/src/components/`

### Deploy
- [ ] Read [DEPLOYMENT.md](DEPLOYMENT.md)
- [ ] Setup production server
- [ ] Configure SSL/HTTPS
- [ ] Setup monitoring

### Develop
- [ ] Add new features
- [ ] Improve UI/UX
- [ ] Optimize performance
- [ ] Add tests

---

## 🎯 Quick Reference

### Start Development
```bash
# Backend
cd backend && python -m app.main

# Frontend
cd frontend && npm run dev
```

### Build for Production
```bash
# Frontend
cd frontend && npm run build

# Backend
cd backend && pip install -r requirements.txt
```

### Run Tests
```bash
# Backend
cd backend && pytest

# Frontend
cd frontend && npm test
```

### Check Status
```bash
# Backend health
curl http://localhost:8000/health

# Frontend
curl http://localhost:3000
```

---

## 🎉 You're Ready!

You now have SoulDub running! Here's what you can do:

✅ Upload videos and dub them to 11 languages
✅ Choose from 50+ dialects
✅ Preserve background music
✅ Download dubbed videos and audio
✅ Process multiple videos concurrently

**Happy dubbing! 🎬🎙️🌍**

---

## 📞 Support

Need help? Check these resources:

- 📖 [Full Documentation](README.md)
- 🏗️ [Architecture Guide](ARCHITECTURE.md)
- 🚢 [Deployment Guide](DEPLOYMENT.md)
- 🎨 [UI Flow Guide](UI_FLOW.md)
- 📋 [Project Summary](SUMMARY.md)

**Enjoy SoulDub!** 🚀

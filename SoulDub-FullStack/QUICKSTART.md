# 🚀 Quick Start Guide

**CONFIDENTIAL - AatonovaZ Technologies**

Get SoulDub running in 5 minutes!

> **For AatonovaZ Technologies Personnel Only**

## Windows Quick Setup

### Option 1: Automated Setup (Recommended)

1. **Run setup script:**
   ```cmd
   setup.bat
   ```

2. **Edit configuration:**
   - Open `backend\.env`
   - Add your `GEMINI_API_KEY=your_key_here`

3. **Set Modal token:**
   ```cmd
   modal token set --token-id ak-ehkJ8P2XDIzwZ7JKdsopqL --token-secret as-5SmrEU4ZkDeJ8Wf9f9pUzx
   ```

4. **Start the app:**
   - Open Terminal 1: `start-backend.bat`
   - Open Terminal 2: `start-frontend.bat`

5. **Open browser:**
   - Go to `http://localhost:3000`

### Option 2: Manual Setup

**Terminal 1 - Backend:**
```cmd
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
REM Edit .env and add your GEMINI_API_KEY
mkdir uploads
mkdir outputs
python -m app.main
```

**Terminal 2 - Frontend:**
```cmd
cd frontend
npm install
npm run dev
```

## Linux/Mac Quick Setup

**Terminal 1 - Backend:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY
mkdir -p uploads outputs
python -m app.main
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## ✅ Verify Setup

1. Backend running: `http://localhost:8000/health`
2. Frontend running: `http://localhost:3000`
3. API docs: `http://localhost:8000/api/docs`

## 🎬 First Dubbing Job

1. Open `http://localhost:3000`
2. Enter your Gemini API key
3. Click "Connect to Services"
4. Upload a video file
5. Select language and dialect
6. Click "Start Dubbing"
7. Wait for processing
8. Download your dubbed video!

## 🔧 Requirements

- Python 3.10+
- Node.js 18+
- FFmpeg (must be in PATH)
- Modal account with deployed apps
- Gemini API key

## 🐛 Common Issues

**"FFmpeg not found":**
- Install FFmpeg and add to PATH
- Windows: Download from ffmpeg.org
- Mac: `brew install ffmpeg`
- Linux: `sudo apt install ffmpeg`

**"Modal connection failed":**
- Run: `modal token set --token-id YOUR_ID --token-secret YOUR_SECRET`
- Verify apps: `modal app list`

**"Port already in use":**
- Change backend port in `.env`
- Change frontend port in `vite.config.js`

## 📚 Next Steps

- Read full [README.md](README.md) for details
- Check API docs at `/api/docs`
- Customize UI in `frontend/src/`
- Modify processing in `backend/app/processor.py`

## 🎉 You're Ready!

Start dubbing videos with AI! 🚀

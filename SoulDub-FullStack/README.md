# SoulDub - AI Video Dubbing Full-Stack Application

Ultra-modern full-stack application for AI-powered video dubbing with voice preservation and BGM separation.

## 🚀 Features

- **Modern React Frontend** with Tailwind CSS and Framer Motion
- **FastAPI Backend** with async processing
- **Real-time Progress Tracking** via WebSocket-style polling
- **Modal Integration** for BGM separation and TTS
- **Gemini AI** for translation
- **Beautiful Glass-morphism UI**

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

## 🤝 Contributing

This is a conversion of the Gradio app to a modern full-stack architecture. Feel free to enhance and customize!

## 📄 License

MIT License - Feel free to use and modify!

## 🙏 Credits

- **Gemini AI** for translation
- **Modal** for GPU processing
- **IndicF5** for TTS
- **Audio Separator** for BGM separation

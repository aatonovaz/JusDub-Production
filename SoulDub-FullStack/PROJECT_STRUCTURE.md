# 📁 SoulDub Project Structure

## Overview

```
SoulDub-FullStack/
├── backend/                    # FastAPI Backend
│   ├── app/
│   │   ├── __init__.py        # Package init
│   │   ├── main.py            # FastAPI application entry
│   │   ├── api.py             # API route handlers
│   │   ├── processor.py       # Core dubbing logic
│   │   ├── models.py          # Pydantic data models
│   │   └── config.py          # Configuration management
│   ├── uploads/               # Temporary upload storage
│   ├── outputs/               # Final output files
│   ├── requirements.txt       # Python dependencies
│   └── .env.example           # Environment template
│
├── frontend/                   # React Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx     # App header with logo
│   │   │   ├── ApiSetup.jsx   # API key configuration
│   │   │   ├── VideoUpload.jsx # Video upload & settings
│   │   │   ├── ProcessingStatus.jsx # Progress tracking
│   │   │   └── Results.jsx    # Final results display
│   │   ├── App.jsx            # Main application component
│   │   ├── main.jsx           # React entry point
│   │   ├── api.js             # API client functions
│   │   └── index.css          # Global styles + Tailwind
│   ├── public/                # Static assets
│   ├── index.html             # HTML template
│   ├── package.json           # Node dependencies
│   ├── vite.config.js         # Vite configuration
│   ├── tailwind.config.js     # Tailwind CSS config
│   └── postcss.config.js      # PostCSS config
│
├── setup.bat                   # Windows setup script
├── start-backend.bat          # Start backend server
├── start-frontend.bat         # Start frontend dev server
├── .gitignore                 # Git ignore rules
├── README.md                  # Full documentation
├── QUICKSTART.md              # Quick start guide
└── PROJECT_STRUCTURE.md       # This file
```

## 🔧 Backend Components

### `main.py`
- FastAPI application initialization
- CORS middleware configuration
- Static file serving for outputs
- Health check endpoints

### `api.py`
- REST API route definitions
- Request/response handling
- Background task management
- Job status endpoints

### `processor.py`
- Core dubbing pipeline logic
- Gemini API integration
- Modal function calls
- Audio/video processing
- FFmpeg operations
- Job state management

### `models.py`
- Pydantic models for validation
- Request/response schemas
- Job status tracking
- Type definitions

### `config.py`
- Environment variable loading
- Application settings
- API key management
- Path configurations

## 🎨 Frontend Components

### `App.jsx`
- Main application state
- Step navigation (setup → upload → processing → results)
- Job polling logic
- Error handling

### `Header.jsx`
- Application branding
- Animated logo
- Navigation bar

### `ApiSetup.jsx`
- API key input form
- Connection testing
- Service status display

### `VideoUpload.jsx`
- Video file upload
- Language/dialect selection
- BGM toggle
- Form validation

### `ProcessingStatus.jsx`
- Real-time progress bar
- Processing step indicators
- Status messages
- Animated loader

### `Results.jsx`
- Video/audio preview
- Download buttons
- Processing statistics
- Reset functionality

### `api.js`
- Axios HTTP client
- API endpoint wrappers
- Request/response handling
- Error management

## 🎯 Key Features

### Backend
- **Async Processing**: Background tasks for long-running jobs
- **Job Queue**: In-memory job status tracking
- **Parallel Processing**: Concurrent Gemini + BGM separation
- **Stream Processing**: Efficient audio segment handling
- **Error Recovery**: Comprehensive error handling

### Frontend
- **Reactive UI**: Real-time updates with polling
- **Smooth Animations**: Framer Motion transitions
- **Glass Morphism**: Modern UI design
- **Responsive**: Mobile-friendly layout
- **Progress Tracking**: Visual feedback at each step

## 🔄 Data Flow

1. **Upload Phase**
   ```
   User → VideoUpload → API → Backend → uploads/
   ```

2. **Processing Phase**
   ```
   Backend → FFmpeg (extract audio)
           → Gemini (translate)
           → Modal BGM (separate)
           → Modal TTS (generate)
           → FFmpeg (merge)
           → outputs/
   ```

3. **Results Phase**
   ```
   outputs/ → Static Server → Frontend → User
   ```

## 🗄️ Storage

### Temporary Files
- `uploads/` - Original uploaded videos
- `temp_*.wav` - Intermediate audio files
- Auto-cleaned after processing

### Output Files
- `outputs/{job_id}_final.mp4` - Dubbed video
- `outputs/{job_id}_audio.wav` - Dubbed audio
- Served via static file endpoint

## 🌐 API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/` | Root info |
| GET | `/health` | Health check |
| POST | `/api/test-connection` | Test API keys |
| POST | `/api/dub` | Create job |
| GET | `/api/job/{id}` | Get status |
| GET | `/api/languages` | List languages |
| GET | `/outputs/{file}` | Download file |

## 🎨 UI Theme

### Colors
- **Primary**: Blue (500-600)
- **Secondary**: Purple (500-600)
- **Background**: Dark gradient (slate-900 → purple-900)
- **Glass**: White/10 with backdrop blur

### Animations
- **Framer Motion**: Page transitions, button hovers
- **CSS**: Loaders, progress bars
- **Tailwind**: Utility-based styling

## 📦 Dependencies

### Backend
- `fastapi` - Web framework
- `uvicorn` - ASGI server
- `google-generativeai` - Gemini API
- `modal` - GPU processing
- `pydub` - Audio manipulation
- `ffmpeg-python` - Video processing

### Frontend
- `react` - UI framework
- `vite` - Build tool
- `tailwindcss` - Styling
- `framer-motion` - Animations
- `axios` - HTTP client
- `lucide-react` - Icons

## 🚀 Deployment

### Backend
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend
```bash
npm run build
# Serve dist/ with nginx or similar
```

## 🔐 Security

- API keys stored in environment variables
- CORS configured for specific origins
- File upload size limits
- Input validation with Pydantic
- Temporary file cleanup

## 📈 Scalability

- Background task processing
- Stateless API design
- Modal GPU auto-scaling
- Static file CDN-ready
- Horizontal scaling capable

## 🎓 Learning Resources

- [FastAPI Docs](https://fastapi.tiangolo.com/)
- [React Docs](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [Modal Docs](https://modal.com/docs)

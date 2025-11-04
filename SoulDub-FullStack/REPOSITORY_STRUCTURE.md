# SoulDub Repository Structure

Complete overview of the repository organization and file purposes.

## 📁 Root Directory

```
SoulDub-FullStack/
├── 📂 backend/              # FastAPI backend application
├── 📂 frontend/             # React frontend application
├── 📄 Configuration Files   # Docker, environment, git
├── 📄 Scripts              # Setup and start scripts
└── 📄 Documentation        # All project documentation
```

---

## 🔧 Configuration Files

| File | Purpose |
|------|---------|
| `.dockerignore` | Files to exclude from Docker builds |
| `.env` | Environment variables (local, not in git) |
| `.env.docker` | Docker environment template |
| `.gitignore` | Files to exclude from git |
| `docker-compose.yml` | Multi-container orchestration |

---

## 🚀 Scripts

### Setup Scripts
| File | Platform | Purpose |
|------|----------|---------|
| `setup.bat` | Windows | Complete setup (backend + frontend) |
| `setup.sh` | Linux/Mac | Complete setup (backend + frontend) |

### Docker Scripts
| File | Platform | Purpose |
|------|----------|---------|
| `docker-start.bat` | Windows | Start Docker containers |
| `docker-start.sh` | Linux/Mac | Start Docker containers |
| `docker-stop.bat` | Windows | Stop Docker containers |
| `docker-stop.sh` | Linux/Mac | Stop Docker containers |

### Development Scripts
| File | Platform | Purpose |
|------|----------|---------|
| `start-backend.bat` | Windows | Start backend only |
| `start-backend.sh` | Linux/Mac | Start backend only |
| `start-frontend.bat` | Windows | Start frontend only |
| `start-frontend.sh` | Linux/Mac | Start frontend only |

---

## 📚 Documentation Files

### Essential Documentation
| File | Purpose | Audience |
|------|---------|----------|
| `README.md` | Project overview and quick links | Everyone |
| `QUICKSTART.md` | 5-minute setup guide | New users |
| `GETTING_STARTED.md` | Detailed setup instructions | Developers |

### Project Documentation
| File | Purpose | Audience |
|------|---------|----------|
| `PROJECT_JOURNEY.md` | Complete development story | Everyone |
| `TECHNICAL_REPORT.md` | Technical specifications | Developers/Architects |
| `FINAL_SUMMARY.md` | Project completion report | Managers/Stakeholders |
| `DOCUMENTATION_INDEX.md` | Documentation navigation | Everyone |

### Deployment Documentation
| File | Purpose | Audience |
|------|---------|----------|
| `DOCKER_GUIDE.md` | Docker deployment guide | DevOps |
| `DOCKER_PLATFORMS.md` | Platform-specific guides | DevOps |
| `DEPLOYMENT.md` | General deployment strategies | DevOps |

### Troubleshooting Documentation
| File | Purpose | Audience |
|------|---------|----------|
| `NETWORK_TROUBLESHOOTING.md` | Network issue solutions | Everyone |

---

## 📂 Backend Directory

```
backend/
├── app/
│   ├── __init__.py          # Package initialization
│   ├── main.py              # FastAPI application entry
│   ├── api.py               # API route definitions
│   ├── processor.py         # Core dubbing logic
│   ├── models.py            # Pydantic data models
│   ├── config.py            # Configuration management
│   └── system_prompt.py     # Gemini AI system prompt
├── uploads/                 # Uploaded videos (created at runtime)
├── outputs/                 # Processed outputs (created at runtime)
├── requirements.txt         # Python dependencies
├── .env.example            # Environment template
├── .env                    # Environment variables (not in git)
└── Dockerfile              # Backend container definition
```

### Backend Files

| File | Lines | Purpose |
|------|-------|---------|
| `main.py` | ~70 | Application initialization, CORS, static files |
| `api.py` | ~150 | 8 API endpoints, request handling |
| `processor.py` | ~950 | Core dubbing logic, audio processing |
| `models.py` | ~80 | Pydantic models for validation |
| `config.py` | ~40 | Settings and configuration |
| `system_prompt.py` | ~50 | Gemini AI instructions |

---

## 📂 Frontend Directory

```
frontend/
├── src/
│   ├── components/
│   │   ├── ApiSetup.jsx         # API configuration
│   │   ├── VideoUpload.jsx      # Video upload & settings
│   │   ├── ProcessingStatus.jsx # Progress tracking
│   │   ├── TranslationReview.jsx# HITL translation review
│   │   └── Results.jsx          # Output display
│   ├── App.jsx                  # Main application
│   ├── main.jsx                 # React entry point
│   ├── index.css                # Global styles
│   └── api.js                   # API client
├── public/                      # Static assets
├── package.json                 # Node dependencies
├── vite.config.js              # Vite configuration
├── tailwind.config.js          # Tailwind configuration
├── postcss.config.js           # PostCSS configuration
├── nginx.conf                  # Nginx configuration
├── index.html                  # HTML template
└── Dockerfile                  # Frontend container definition
```

### Frontend Files

| File | Lines | Purpose |
|------|-------|---------|
| `App.jsx` | ~150 | Main app logic, state management |
| `ApiSetup.jsx` | ~120 | API key setup, connection test |
| `VideoUpload.jsx` | ~200 | Video upload, language selection |
| `ProcessingStatus.jsx` | ~100 | Real-time progress display |
| `TranslationReview.jsx` | ~180 | HITL translation editing |
| `Results.jsx` | ~120 | Output display, downloads |
| `api.js` | ~50 | Axios API client |
| `index.css` | ~150 | Tailwind + custom styles |

---

## 📊 File Statistics

### By Type
| Type | Count | Purpose |
|------|-------|---------|
| Python Files | 6 | Backend logic |
| JavaScript Files | 11 | Frontend logic |
| Markdown Files | 11 | Documentation |
| Config Files | 10 | Configuration |
| Scripts | 8 | Automation |
| Docker Files | 3 | Containerization |

### By Purpose
| Purpose | Count |
|---------|-------|
| Source Code | 17 |
| Documentation | 11 |
| Configuration | 10 |
| Scripts | 8 |
| Docker | 3 |

### Total
- **Files:** 49
- **Lines of Code:** ~6,500
- **Documentation:** ~15,000 words

---

## 🎯 File Relationships

### Frontend → Backend
```
App.jsx → api.js → Backend API Endpoints
  ↓
Components use api.js for all backend communication
```

### Backend Flow
```
main.py → api.py → processor.py → External Services
  ↓         ↓          ↓
CORS    Endpoints   Core Logic
```

### Docker Flow
```
docker-compose.yml
  ├── backend/Dockerfile → Backend Container
  └── frontend/Dockerfile → Frontend Container
```

---

## 📝 File Naming Conventions

### Python Files
- `snake_case.py` for modules
- `PascalCase` for classes
- `snake_case` for functions

### JavaScript Files
- `PascalCase.jsx` for components
- `camelCase.js` for utilities
- `camelCase` for functions

### Documentation Files
- `UPPERCASE.md` for main docs
- Descriptive names
- Consistent formatting

### Scripts
- `kebab-case.sh` for Linux/Mac
- `kebab-case.bat` for Windows
- Descriptive action names

---

## 🔍 Finding Files

### By Feature
| Feature | Files |
|---------|-------|
| Video Upload | `VideoUpload.jsx`, `api.py`, `processor.py` |
| Translation | `processor.py`, `system_prompt.py` |
| HITL Review | `TranslationReview.jsx`, `api.py`, `processor.py` |
| Audio Processing | `processor.py` |
| Docker | `docker-compose.yml`, `Dockerfile` (x2) |

### By Task
| Task | Files |
|------|-------|
| Setup | `setup.bat/sh`, `GETTING_STARTED.md` |
| Development | `start-*.bat/sh`, `QUICKSTART.md` |
| Deployment | `docker-*.bat/sh`, `DOCKER_GUIDE.md` |
| Troubleshooting | `NETWORK_TROUBLESHOOTING.md` |
| Understanding | `PROJECT_JOURNEY.md`, `TECHNICAL_REPORT.md` |

---

## 🗂️ Directory Purposes

### `/backend`
- FastAPI application
- Core processing logic
- API endpoints
- Configuration

### `/frontend`
- React application
- UI components
- Styling
- Build configuration

### `/backend/uploads`
- Temporary video storage
- Job state persistence
- Created at runtime
- Not in git

### `/backend/outputs`
- Processed video/audio
- Final outputs
- Created at runtime
- Not in git

---

## 🔒 Security Notes

### Sensitive Files (Not in Git)
- `.env` - Environment variables
- `backend/.env` - Backend environment
- `backend/uploads/` - User uploads
- `backend/outputs/` - Processed files

### Public Files (In Git)
- `.env.example` - Template only
- `.env.docker` - Template only
- All source code
- All documentation

---

## 📦 Dependencies

### Backend Dependencies
- Listed in `backend/requirements.txt`
- ~20 packages
- Python 3.10+ required

### Frontend Dependencies
- Listed in `frontend/package.json`
- ~15 packages
- Node.js 18+ required

### System Dependencies
- FFmpeg (audio/video processing)
- Docker (containerization)
- Git (version control)

---

## 🔄 Update Procedures

### Adding New Features
1. Update source code
2. Update documentation
3. Update this structure file
4. Test thoroughly
5. Update version numbers

### Adding New Documentation
1. Create markdown file
2. Add to `DOCUMENTATION_INDEX.md`
3. Update `README.md` if needed
4. Cross-reference related docs

### Modifying Structure
1. Update actual structure
2. Update this document
3. Update `DOCUMENTATION_INDEX.md`
4. Notify team members

---

## ✅ Repository Health

### Code Organization
- ✅ Clear separation of concerns
- ✅ Logical directory structure
- ✅ Consistent naming
- ✅ Well-documented

### Documentation
- ✅ Comprehensive coverage
- ✅ Easy to navigate
- ✅ Up to date
- ✅ Well-organized

### Configuration
- ✅ Environment-based
- ✅ Secure (no secrets in git)
- ✅ Well-documented
- ✅ Easy to modify

### Scripts
- ✅ Cross-platform support
- ✅ Clear purposes
- ✅ Well-tested
- ✅ Documented

---

**Company:** AatonovaZ Technologies  
**Last Updated:** November 4, 2025  
**Version:** 1.0.0  
**Status:** Complete and Clean ✅  
**Classification:** Confidential - Internal Use Only

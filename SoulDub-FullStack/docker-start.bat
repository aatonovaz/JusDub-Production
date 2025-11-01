@echo off
echo ========================================
echo Starting SoulDub with Docker
echo ========================================
echo.

REM Check if .env exists
if not exist .env (
    echo Creating .env file from template...
    copy .env.docker .env
    echo.
    echo ⚠️  IMPORTANT: Edit .env and add your GEMINI_API_KEY
    echo.
    pause
)

echo Building and starting containers...
docker-compose up -d --build

echo.
echo ========================================
echo SoulDub is starting!
echo ========================================
echo.
echo Frontend: http://localhost
echo Backend:  http://localhost:8000
echo API Docs: http://localhost:8000/api/docs
echo.
echo View logs: docker-compose logs -f
echo Stop:      docker-compose down
echo ========================================

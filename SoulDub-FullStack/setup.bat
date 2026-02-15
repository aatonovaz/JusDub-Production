@echo off
echo ========================================
echo SoulDub Full-Stack Setup (Windows)
echo ========================================
echo.

echo [1/4] Setting up Backend...
cd backend
python -m venv venv
call venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
mkdir uploads 2>nul
mkdir outputs 2>nul
echo Backend setup complete!
echo.

echo [2/4] Setting up Frontend...
cd ..\soul-ai-studio
call npm install
echo Frontend setup complete!
echo.

echo [3/4] Setting Modal Token...
echo Please run this command manually:
echo modal token set --token-id ak-ehkJ8P2XDIzwZ7JKdsopqL --token-secret as-5SmrEU4ZkDeJ8Wf9f9pUzx
echo.

echo [4/4] Setup Complete!
echo.
echo ========================================
echo Next Steps:
echo ========================================
echo 1. Edit backend\.env and add your GEMINI_API_KEY
echo 2. Set Modal token (command shown above)
echo 3. Start backend: cd backend ^&^& venv\Scripts\activate ^&^& python -m app.main
echo 4. Start frontend: cd soul-ai-studio ^&^& npm run dev
echo 5. Open http://localhost:3000
echo ========================================
pause

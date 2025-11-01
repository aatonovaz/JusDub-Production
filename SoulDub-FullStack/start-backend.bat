@echo off
echo Starting SoulDub Backend...
cd backend
call venv\Scripts\activate
python -m app.main

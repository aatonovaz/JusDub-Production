#!/bin/bash

echo "========================================"
echo "SoulDub Full-Stack Setup (Linux/Mac)"
echo "========================================"
echo ""

# Check Python
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 not found. Please install Python 3.10+"
    exit 1
fi

# Check Node
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+"
    exit 1
fi

# Check FFmpeg
if ! command -v ffmpeg &> /dev/null; then
    echo "⚠️  FFmpeg not found. Please install FFmpeg for video processing"
    echo "   Ubuntu/Debian: sudo apt install ffmpeg"
    echo "   macOS: brew install ffmpeg"
fi

echo "[1/4] Setting up Backend..."
cd backend

# Create virtual environment
python3 -m venv venv

# Activate virtual environment
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment file
cp .env.example .env

# Create directories
mkdir -p uploads outputs

echo "✅ Backend setup complete!"
echo ""

echo "[2/4] Setting up Frontend..."
cd ../frontend

# Install dependencies
npm install

echo "✅ Frontend setup complete!"
echo ""

echo "[3/4] Setting Modal Token..."
echo "Please run this command manually:"
echo "modal token set --token-id ak-ehkJ8P2XDIzwZ7JKdsopqL --token-secret as-5SmrEU4ZkDeJ8Wf9f9pUzx"
echo ""

echo "[4/4] Setup Complete!"
echo ""
echo "========================================"
echo "Next Steps:"
echo "========================================"
echo "1. Edit backend/.env and add your GEMINI_API_KEY"
echo "2. Set Modal token (command shown above)"
echo "3. Start backend: cd backend && source venv/bin/activate && python -m app.main"
echo "4. Start frontend: cd frontend && npm run dev"
echo "5. Open http://localhost:3000"
echo "========================================"

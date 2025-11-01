#!/bin/bash

echo "========================================"
echo "Starting SoulDub with Docker"
echo "========================================"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "Creating .env file from template..."
    cp .env.docker .env
    echo ""
    echo "⚠️  IMPORTANT: Edit .env and add your GEMINI_API_KEY"
    echo ""
    read -p "Press enter to continue after editing .env..."
fi

echo "Building and starting containers..."
docker-compose up -d --build

echo ""
echo "========================================"
echo "SoulDub is starting!"
echo "========================================"
echo ""
echo "Frontend: http://localhost"
echo "Backend:  http://localhost:8000"
echo "API Docs: http://localhost:8000/api/docs"
echo ""
echo "View logs: docker-compose logs -f"
echo "Stop:      docker-compose down"
echo "========================================"

#!/bin/bash
echo "Starting SoulDub Backend..."
cd backend
source ../.venv/bin/activate
python -m app.main

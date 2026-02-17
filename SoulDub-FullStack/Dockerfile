# ============================================
# JusDub — Unified Dockerfile (Frontend + Backend)
# Deploys as a single Cloud Run service
# ============================================

# ---------- Stage 1: Build Frontend ----------
FROM node:20-slim AS frontend-builder

WORKDIR /frontend

# Copy package files first for better caching
COPY soul-ai-studio/package.json soul-ai-studio/package-lock.json* ./

# Install dependencies
RUN npm install

# Copy the rest of the frontend source
COPY soul-ai-studio/ .

# Build args for Firebase config (injected at build time)
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_STORAGE_BUCKET
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_API_URL=""

# Expose args as environment variables for the build process (Vite needs these)
ENV VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY
ENV VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN
ENV VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID
ENV VITE_FIREBASE_STORAGE_BUCKET=$VITE_FIREBASE_STORAGE_BUCKET
ENV VITE_FIREBASE_MESSAGING_SENDER_ID=$VITE_FIREBASE_MESSAGING_SENDER_ID
ENV VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID
ENV VITE_API_URL=$VITE_API_URL

# Build the frontend
RUN npm run build


# ---------- Stage 2: Python Backend + Serve Frontend ----------
FROM python:3.10-slim

WORKDIR /app

# Install system dependencies (FFmpeg for audio/video processing)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Copy and install Python dependencies
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application code
COPY backend/app/ ./app/

# Copy built frontend from Stage 1
COPY --from=frontend-builder /frontend/dist ./static

# Create necessary directories
RUN mkdir -p uploads outputs temp

# Expose port (Cloud Run uses PORT env var, default 8080)
EXPOSE 8080

# Run the application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]

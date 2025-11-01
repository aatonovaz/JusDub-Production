# 🐳 Docker Deployment Guide

Complete guide for running SoulDub with Docker locally and on any cloud platform.

## Quick Start (Local)

### Prerequisites
- Docker Desktop installed
- Docker Compose installed
- 8GB+ RAM recommended

### 1. Setup Environment

```bash
# Copy environment template
cp .env.docker .env

# Edit .env and add your API keys
# REQUIRED: GEMINI_API_KEY
```

### 2. Build and Run

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Check status
docker-compose ps
```

### 3. Access Application

- **Frontend**: http://localhost
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/api/docs
- **Health Check**: http://localhost:8000/health

### 4. Stop Services

```bash
# Stop services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

---

## Architecture

```
┌─────────────────────────────────────────┐
│           Docker Network                 │
│                                          │
│  ┌──────────────┐    ┌──────────────┐  │
│  │   Frontend   │    │   Backend    │  │
│  │   (Nginx)    │───▶│  (FastAPI)   │  │
│  │   Port 80    │    │  Port 8000   │  │
│  └──────────────┘    └──────────────┘  │
│         │                    │          │
└─────────┼────────────────────┼──────────┘
          │                    │
          ▼                    ▼
    User Browser         Uploads/Outputs
                         (Volumes)
```

---

## Services

### Backend Service
- **Image**: Python 3.10-slim
- **Port**: 8000
- **Includes**: FFmpeg, FastAPI, Modal, Gemini
- **Volumes**: uploads/, outputs/
- **Health Check**: /health endpoint

### Frontend Service
- **Image**: Nginx Alpine
- **Port**: 80
- **Includes**: React build, Nginx config
- **Proxy**: Routes /api to backend
- **Health Check**: HTTP GET /

---

## Environment Variables

### Required

```env
GEMINI_API_KEY=your_key_here
MODAL_TOKEN_ID=your_token_id
MODAL_TOKEN_SECRET=your_token_secret
```

### Optional (with defaults)

```env
TTS_MAX_WORKERS=20
TTS_BATCH_SIZE=20
TTS_TIMEOUT=120
ALLOWED_ORIGINS=http://localhost
```

---

## Production Deployment

### AWS (ECS/Fargate)

```bash
# 1. Build and push images
docker build -t souldub-backend:latest ./backend
docker build -t souldub-frontend:latest ./frontend

docker tag souldub-backend:latest YOUR_ECR/souldub-backend:latest
docker tag souldub-frontend:latest YOUR_ECR/souldub-frontend:latest

docker push YOUR_ECR/souldub-backend:latest
docker push YOUR_ECR/souldub-frontend:latest

# 2. Create ECS task definition
# 3. Create ECS service
# 4. Configure load balancer
```

### Google Cloud (Cloud Run)

```bash
# 1. Build and push to GCR
gcloud builds submit --tag gcr.io/PROJECT_ID/souldub-backend ./backend
gcloud builds submit --tag gcr.io/PROJECT_ID/souldub-frontend ./frontend

# 2. Deploy to Cloud Run
gcloud run deploy souldub-backend \
  --image gcr.io/PROJECT_ID/souldub-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated

gcloud run deploy souldub-frontend \
  --image gcr.io/PROJECT_ID/souldub-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

### Azure (Container Instances)

```bash
# 1. Build and push to ACR
az acr build --registry YOUR_ACR --image souldub-backend:latest ./backend
az acr build --registry YOUR_ACR --image souldub-frontend:latest ./frontend

# 2. Create container group
az container create \
  --resource-group YOUR_RG \
  --name souldub \
  --image YOUR_ACR.azurecr.io/souldub-backend:latest \
  --ports 8000 \
  --environment-variables GEMINI_API_KEY=xxx
```

### DigitalOcean (App Platform)

```bash
# 1. Push to Docker Hub or DO Container Registry
docker build -t YOUR_USERNAME/souldub-backend:latest ./backend
docker build -t YOUR_USERNAME/souldub-frontend:latest ./frontend

docker push YOUR_USERNAME/souldub-backend:latest
docker push YOUR_USERNAME/souldub-frontend:latest

# 2. Create app via DO dashboard or doctl
doctl apps create --spec app-spec.yaml
```

### Kubernetes (Any Cloud)

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: souldub-backend
spec:
  replicas: 2
  selector:
    matchLabels:
      app: souldub-backend
  template:
    metadata:
      labels:
        app: souldub-backend
    spec:
      containers:
      - name: backend
        image: YOUR_REGISTRY/souldub-backend:latest
        ports:
        - containerPort: 8000
        env:
        - name: GEMINI_API_KEY
          valueFrom:
            secretKeyRef:
              name: souldub-secrets
              key: gemini-api-key
```

---

## Docker Compose Variants

### Development

```yaml
# docker-compose.dev.yml
version: '3.8'
services:
  backend:
    build: ./backend
    volumes:
      - ./backend:/app  # Hot reload
    environment:
      - RELOAD=true
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Production

```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  backend:
    image: YOUR_REGISTRY/souldub-backend:latest
    restart: always
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '2'
          memory: 4G
```

---

## Volumes and Persistence

### Local Development

```bash
# Volumes are mapped to host
./backend/uploads → /app/uploads
./backend/outputs → /app/outputs
```

### Production

```bash
# Use named volumes or cloud storage
docker volume create souldub-uploads
docker volume create souldub-outputs

# Or use S3/GCS/Azure Blob
```

---

## Networking

### Local (Bridge Network)

```
frontend:80 → backend:8000
```

### Production (Load Balancer)

```
Internet → Load Balancer → Frontend:80 → Backend:8000
```

---

## Health Checks

### Backend

```bash
curl http://localhost:8000/health
# Response: {"status":"healthy"}
```

### Frontend

```bash
curl http://localhost/
# Response: HTML page
```

### Docker Health Status

```bash
docker-compose ps
# Shows health status for each service
```

---

## Monitoring

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend

# Last 100 lines
docker-compose logs --tail=100 backend
```

### Resource Usage

```bash
# Container stats
docker stats

# Specific container
docker stats souldub-backend
```

---

## Troubleshooting

### Backend Won't Start

```bash
# Check logs
docker-compose logs backend

# Common issues:
# 1. Missing API keys in .env
# 2. Port 8000 already in use
# 3. FFmpeg not installed (should be in Dockerfile)
```

### Frontend Won't Start

```bash
# Check logs
docker-compose logs frontend

# Common issues:
# 1. Port 80 already in use
# 2. Build failed (check node_modules)
# 3. Nginx config error
```

### Can't Connect to Backend

```bash
# Check network
docker network inspect souldub-network

# Test backend directly
curl http://localhost:8000/health

# Check nginx proxy config
docker exec souldub-frontend cat /etc/nginx/conf.d/default.conf
```

### Volumes Not Persisting

```bash
# Check volume mounts
docker-compose config

# Verify volumes exist
docker volume ls

# Inspect volume
docker volume inspect souldub_uploads
```

---

## Optimization

### Build Cache

```bash
# Use BuildKit for faster builds
DOCKER_BUILDKIT=1 docker-compose build

# Build with no cache
docker-compose build --no-cache
```

### Image Size

```bash
# Check image sizes
docker images | grep souldub

# Backend: ~800MB (includes FFmpeg)
# Frontend: ~25MB (nginx alpine)
```

### Multi-Stage Builds

Both Dockerfiles use multi-stage builds:
- Frontend: Build stage + Nginx stage
- Backend: Optimized with slim base image

---

## Security

### Best Practices

1. **Don't commit .env files**
2. **Use secrets management** in production
3. **Run as non-root user** (add to Dockerfile)
4. **Scan images** for vulnerabilities
5. **Use specific image tags** (not :latest)

### Scanning Images

```bash
# Using Docker Scout
docker scout cves souldub-backend:latest

# Using Trivy
trivy image souldub-backend:latest
```

---

## Backup and Restore

### Backup Volumes

```bash
# Backup uploads
docker run --rm -v souldub_uploads:/data -v $(pwd):/backup \
  alpine tar czf /backup/uploads-backup.tar.gz /data

# Backup outputs
docker run --rm -v souldub_outputs:/data -v $(pwd):/backup \
  alpine tar czf /backup/outputs-backup.tar.gz /data
```

### Restore Volumes

```bash
# Restore uploads
docker run --rm -v souldub_uploads:/data -v $(pwd):/backup \
  alpine tar xzf /backup/uploads-backup.tar.gz -C /

# Restore outputs
docker run --rm -v souldub_outputs:/data -v $(pwd):/backup \
  alpine tar xzf /backup/outputs-backup.tar.gz -C /
```

---

## CI/CD Integration

### GitHub Actions

```yaml
name: Build and Deploy
on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Build images
        run: docker-compose build
      - name: Push to registry
        run: |
          docker push YOUR_REGISTRY/souldub-backend:latest
          docker push YOUR_REGISTRY/souldub-frontend:latest
```

---

## Performance Tuning

### Backend

```yaml
deploy:
  resources:
    limits:
      cpus: '4'
      memory: 8G
    reservations:
      cpus: '2'
      memory: 4G
```

### Frontend

```yaml
deploy:
  resources:
    limits:
      cpus: '0.5'
      memory: 512M
```

---

## Quick Commands Reference

```bash
# Start
docker-compose up -d

# Stop
docker-compose down

# Restart
docker-compose restart

# Rebuild
docker-compose up -d --build

# View logs
docker-compose logs -f

# Shell access
docker exec -it souldub-backend bash
docker exec -it souldub-frontend sh

# Clean up
docker-compose down -v
docker system prune -a
```

---

## Support

For issues:
1. Check logs: `docker-compose logs`
2. Verify .env file has all required keys
3. Ensure ports 80 and 8000 are available
4. Check Docker has enough resources (8GB+ RAM)

Your SoulDub app is now fully Dockerized and ready for any deployment platform! 🐳🚀

# 🌐 Docker Platform Deployment Guide

Deploy SoulDub to any cloud platform using Docker.

## 🚀 Platform-Specific Guides

---

## AWS Deployment

### Option 1: ECS Fargate (Recommended)

**Advantages**: Serverless, auto-scaling, managed

```bash
# 1. Create ECR repositories
aws ecr create-repository --repository-name souldub-backend
aws ecr create-repository --repository-name souldub-frontend

# 2. Login to ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin YOUR_ACCOUNT.dkr.ecr.us-east-1.amazonaws.com

# 3. Build and push
docker build -t souldub-backend:latest ./backend
docker tag souldub-backend:latest YOUR_ACCOUNT.dkr.ecr.us-east-1.amazonaws.com/souldub-backend:latest
docker push YOUR_ACCOUNT.dkr.ecr.us-east-1.amazonaws.com/souldub-backend:latest

docker build -t souldub-frontend:latest ./frontend
docker tag souldub-frontend:latest YOUR_ACCOUNT.dkr.ecr.us-east-1.amazonaws.com/souldub-frontend:latest
docker push YOUR_ACCOUNT.dkr.ecr.us-east-1.amazonaws.com/souldub-frontend:latest

# 4. Create ECS cluster
aws ecs create-cluster --cluster-name souldub-cluster

# 5. Create task definition (see task-definition.json)
aws ecs register-task-definition --cli-input-json file://task-definition.json

# 6. Create service
aws ecs create-service \
  --cluster souldub-cluster \
  --service-name souldub-service \
  --task-definition souldub-task \
  --desired-count 1 \
  --launch-type FARGATE
```

### Option 2: EC2 with Docker

```bash
# 1. Launch EC2 instance (Ubuntu 22.04)
# 2. SSH into instance
ssh -i your-key.pem ubuntu@your-instance-ip

# 3. Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker ubuntu

# 4. Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 5. Clone and deploy
git clone YOUR_REPO souldub
cd souldub
cp .env.docker .env
# Edit .env with your keys
docker-compose up -d
```

---

## Google Cloud Platform

### Option 1: Cloud Run (Recommended)

**Advantages**: Serverless, auto-scaling, pay-per-use

```bash
# 1. Enable APIs
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com

# 2. Build and push to GCR
cd backend
gcloud builds submit --tag gcr.io/PROJECT_ID/souldub-backend

cd ../frontend
gcloud builds submit --tag gcr.io/PROJECT_ID/souldub-frontend

# 3. Deploy backend
gcloud run deploy souldub-backend \
  --image gcr.io/PROJECT_ID/souldub-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 4Gi \
  --cpu 2 \
  --timeout 600 \
  --set-env-vars GEMINI_API_KEY=xxx,MODAL_TOKEN_ID=xxx,MODAL_TOKEN_SECRET=xxx

# 4. Deploy frontend
gcloud run deploy souldub-frontend \
  --image gcr.io/PROJECT_ID/souldub-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars BACKEND_URL=https://souldub-backend-xxx.run.app
```

### Option 2: GKE (Kubernetes)

```bash
# 1. Create GKE cluster
gcloud container clusters create souldub-cluster \
  --num-nodes=2 \
  --machine-type=n1-standard-2

# 2. Deploy with kubectl
kubectl apply -f k8s/
```

---

## Azure

### Option 1: Container Instances

**Advantages**: Simple, fast deployment

```bash
# 1. Create resource group
az group create --name souldub-rg --location eastus

# 2. Create ACR
az acr create --resource-group souldub-rg --name souldubacr --sku Basic

# 3. Build and push
az acr build --registry souldubacr --image souldub-backend:latest ./backend
az acr build --registry souldubacr --image souldub-frontend:latest ./frontend

# 4. Deploy container group
az container create \
  --resource-group souldub-rg \
  --name souldub-backend \
  --image souldubacr.azurecr.io/souldub-backend:latest \
  --cpu 2 \
  --memory 4 \
  --ports 8000 \
  --environment-variables \
    GEMINI_API_KEY=xxx \
    MODAL_TOKEN_ID=xxx \
    MODAL_TOKEN_SECRET=xxx
```

### Option 2: App Service

```bash
# 1. Create App Service plan
az appservice plan create \
  --name souldub-plan \
  --resource-group souldub-rg \
  --is-linux \
  --sku B1

# 2. Create web app
az webapp create \
  --resource-group souldub-rg \
  --plan souldub-plan \
  --name souldub-app \
  --deployment-container-image-name souldubacr.azurecr.io/souldub-backend:latest
```

---

## DigitalOcean

### Option 1: App Platform (Recommended)

**Advantages**: Simple, managed, affordable

```bash
# 1. Install doctl
# Download from: https://docs.digitalocean.com/reference/doctl/

# 2. Authenticate
doctl auth init

# 3. Create app spec (app-spec.yaml)
# See example below

# 4. Deploy
doctl apps create --spec app-spec.yaml

# 5. Get app URL
doctl apps list
```

**app-spec.yaml**:
```yaml
name: souldub
services:
  - name: backend
    image:
      registry_type: DOCKER_HUB
      repository: YOUR_USERNAME/souldub-backend
      tag: latest
    http_port: 8000
    instance_count: 1
    instance_size_slug: professional-xs
    envs:
      - key: GEMINI_API_KEY
        value: ${GEMINI_API_KEY}
      - key: MODAL_TOKEN_ID
        value: ${MODAL_TOKEN_ID}
      - key: MODAL_TOKEN_SECRET
        value: ${MODAL_TOKEN_SECRET}
  
  - name: frontend
    image:
      registry_type: DOCKER_HUB
      repository: YOUR_USERNAME/souldub-frontend
      tag: latest
    http_port: 80
    instance_count: 1
    instance_size_slug: basic-xxs
```

### Option 2: Droplet

```bash
# 1. Create Droplet (Ubuntu 22.04)
doctl compute droplet create souldub \
  --size s-2vcpu-4gb \
  --image ubuntu-22-04-x64 \
  --region nyc1

# 2. SSH and setup
ssh root@your-droplet-ip

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Install Docker Compose
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Clone and deploy
git clone YOUR_REPO souldub
cd souldub
cp .env.docker .env
# Edit .env
docker-compose up -d
```

---

## Heroku

### Using Container Registry

```bash
# 1. Login to Heroku
heroku login
heroku container:login

# 2. Create app
heroku create souldub-app

# 3. Set environment variables
heroku config:set GEMINI_API_KEY=xxx -a souldub-app
heroku config:set MODAL_TOKEN_ID=xxx -a souldub-app
heroku config:set MODAL_TOKEN_SECRET=xxx -a souldub-app

# 4. Push and release
heroku container:push web -a souldub-app
heroku container:release web -a souldub-app

# 5. Open app
heroku open -a souldub-app
```

---

## Render

### Using Docker

```bash
# 1. Create render.yaml
# See example below

# 2. Connect GitHub repo to Render
# 3. Deploy automatically on push
```

**render.yaml**:
```yaml
services:
  - type: web
    name: souldub-backend
    env: docker
    dockerfilePath: ./backend/Dockerfile
    envVars:
      - key: GEMINI_API_KEY
        sync: false
      - key: MODAL_TOKEN_ID
        sync: false
      - key: MODAL_TOKEN_SECRET
        sync: false
  
  - type: web
    name: souldub-frontend
    env: docker
    dockerfilePath: ./frontend/Dockerfile
```

---

## Railway

### One-Click Deploy

```bash
# 1. Install Railway CLI
npm install -g @railway/cli

# 2. Login
railway login

# 3. Initialize project
railway init

# 4. Deploy
railway up

# 5. Set environment variables
railway variables set GEMINI_API_KEY=xxx
railway variables set MODAL_TOKEN_ID=xxx
railway variables set MODAL_TOKEN_SECRET=xxx
```

---

## Fly.io

### Deploy with Fly

```bash
# 1. Install flyctl
curl -L https://fly.io/install.sh | sh

# 2. Login
flyctl auth login

# 3. Launch app
flyctl launch

# 4. Set secrets
flyctl secrets set GEMINI_API_KEY=xxx
flyctl secrets set MODAL_TOKEN_ID=xxx
flyctl secrets set MODAL_TOKEN_SECRET=xxx

# 5. Deploy
flyctl deploy
```

---

## Platform Comparison

| Platform | Ease | Cost | Scalability | Best For |
|----------|------|------|-------------|----------|
| **AWS ECS** | Medium | $$ | Excellent | Enterprise |
| **GCP Cloud Run** | Easy | $ | Excellent | Serverless |
| **Azure ACI** | Easy | $$ | Good | Microsoft stack |
| **DigitalOcean** | Easy | $ | Good | Startups |
| **Heroku** | Very Easy | $$$ | Good | Quick deploy |
| **Render** | Very Easy | $$ | Good | Modern apps |
| **Railway** | Very Easy | $ | Good | Side projects |
| **Fly.io** | Easy | $ | Excellent | Edge computing |

---

## Cost Estimates (Monthly)

### Small Scale (< 100 videos/day)
- **DigitalOcean**: $12-24/month
- **Railway**: $5-15/month
- **Render**: $7-20/month
- **Fly.io**: $5-15/month

### Medium Scale (100-1000 videos/day)
- **AWS ECS**: $50-150/month
- **GCP Cloud Run**: $30-100/month
- **Azure**: $50-150/month
- **DigitalOcean**: $48-96/month

### Large Scale (1000+ videos/day)
- **AWS ECS**: $200-500/month
- **GCP Cloud Run**: $150-400/month
- **Kubernetes**: $300-1000/month

*Note: Costs vary based on usage, region, and specific configuration*

---

## Recommended Platforms

### For Beginners
1. **DigitalOcean App Platform** - Simple, affordable
2. **Railway** - One-click deploy
3. **Render** - Easy setup

### For Production
1. **AWS ECS Fargate** - Reliable, scalable
2. **GCP Cloud Run** - Serverless, cost-effective
3. **Azure Container Instances** - Enterprise-ready

### For Scale
1. **Kubernetes (GKE/EKS/AKS)** - Maximum control
2. **AWS ECS** - Proven at scale
3. **GCP Cloud Run** - Auto-scaling

---

## Quick Deploy Commands

### DigitalOcean
```bash
doctl apps create --spec app-spec.yaml
```

### Railway
```bash
railway up
```

### Render
```bash
# Connect GitHub repo in dashboard
```

### Fly.io
```bash
flyctl launch && flyctl deploy
```

### Heroku
```bash
heroku container:push web && heroku container:release web
```

---

## Support

Choose your platform based on:
- **Budget**: Railway, Fly.io, DigitalOcean
- **Simplicity**: Render, Railway, Heroku
- **Scale**: AWS, GCP, Kubernetes
- **Enterprise**: Azure, AWS, GCP

All platforms work with the same Docker setup! 🐳

Your SoulDub app is now ready for deployment anywhere! 🚀

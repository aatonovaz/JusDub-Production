# 🚀 Deployment Guide

Complete guide for deploying SoulDub to production.

## 📋 Pre-Deployment Checklist

- [ ] FFmpeg installed on server
- [ ] Python 3.10+ installed
- [ ] Node.js 18+ installed
- [ ] Modal apps deployed and accessible
- [ ] Gemini API key obtained
- [ ] Domain name configured (optional)
- [ ] SSL certificate ready (optional)

## 🖥️ Server Requirements

### Minimum Specs
- **CPU**: 2 cores
- **RAM**: 4GB
- **Storage**: 50GB SSD
- **OS**: Ubuntu 20.04+ / Windows Server 2019+

### Recommended Specs
- **CPU**: 4+ cores
- **RAM**: 8GB+
- **Storage**: 100GB+ SSD
- **OS**: Ubuntu 22.04 LTS

## 🐧 Linux Deployment (Ubuntu)

### 1. System Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y python3.10 python3.10-venv python3-pip nodejs npm ffmpeg nginx

# Install PM2 for process management
sudo npm install -g pm2
```

### 2. Clone & Setup

```bash
# Clone repository
git clone <your-repo-url> souldub
cd souldub

# Backend setup
cd backend
python3.10 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with production values
mkdir -p uploads outputs

# Frontend setup
cd ../frontend
npm install
npm run build
```

### 3. Configure Environment

Edit `backend/.env`:
```env
GEMINI_API_KEY=your_production_key
MODAL_TOKEN_ID=your_token_id
MODAL_TOKEN_SECRET=your_token_secret
HOST=0.0.0.0
PORT=8000
RELOAD=false
ALLOWED_ORIGINS=https://yourdomain.com
```

### 4. Setup Nginx

Create `/etc/nginx/sites-available/souldub`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Frontend
    location / {
        root /path/to/souldub/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Output files
    location /outputs {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
    }

    # File upload size
    client_max_body_size 500M;
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/souldub /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 5. Setup SSL (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### 6. Start Services with PM2

```bash
# Start backend
cd /path/to/souldub/backend
pm2 start "venv/bin/python -m app.main" --name souldub-backend

# Save PM2 config
pm2 save
pm2 startup
```

### 7. Setup Firewall

```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

## 🪟 Windows Server Deployment

### 1. Install Prerequisites

- Install Python 3.10+ from python.org
- Install Node.js 18+ from nodejs.org
- Install FFmpeg and add to PATH
- Install IIS or use Python's built-in server

### 2. Setup Application

```cmd
REM Clone and setup
git clone <your-repo-url> souldub
cd souldub

REM Backend
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
REM Edit .env
mkdir uploads outputs

REM Frontend
cd ..\frontend
npm install
npm run build
```

### 3. Run as Windows Service

Use NSSM (Non-Sucking Service Manager):

```cmd
REM Download NSSM from nssm.cc

REM Install backend service
nssm install SoulDubBackend "C:\path\to\souldub\backend\venv\Scripts\python.exe" "-m app.main"
nssm set SoulDubBackend AppDirectory "C:\path\to\souldub\backend"
nssm start SoulDubBackend
```

### 4. Configure IIS

- Create new website pointing to `frontend/dist`
- Setup reverse proxy to `http://localhost:8000` for `/api` and `/outputs`
- Configure URL Rewrite for SPA routing

## 🐳 Docker Deployment

### Backend Dockerfile

Create `backend/Dockerfile`:

```dockerfile
FROM python:3.10-slim

RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/

RUN mkdir -p uploads outputs

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Frontend Dockerfile

Create `frontend/Dockerfile`:

```dockerfile
FROM node:18-alpine as build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
```

### Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - MODAL_TOKEN_ID=${MODAL_TOKEN_ID}
      - MODAL_TOKEN_SECRET=${MODAL_TOKEN_SECRET}
    volumes:
      - ./backend/uploads:/app/uploads
      - ./backend/outputs:/app/outputs
    restart: unless-stopped

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped
```

Run:
```bash
docker-compose up -d
```

## ☁️ Cloud Deployment

### AWS EC2

1. Launch Ubuntu 22.04 instance (t3.medium or larger)
2. Configure security group (ports 22, 80, 443)
3. Follow Linux deployment steps
4. Use Elastic IP for static address
5. Setup CloudFront for CDN (optional)

### Google Cloud Platform

1. Create Compute Engine instance
2. Follow Linux deployment steps
3. Use Cloud Load Balancer
4. Setup Cloud CDN for outputs

### Azure

1. Create Virtual Machine (Ubuntu)
2. Follow Linux deployment steps
3. Use Azure Load Balancer
4. Setup Azure CDN

### DigitalOcean

1. Create Droplet (Ubuntu 22.04)
2. Follow Linux deployment steps
3. Use DigitalOcean Spaces for file storage
4. Setup CDN

## 🔧 Production Optimizations

### Backend

1. **Use Gunicorn with workers:**
```bash
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

2. **Enable caching:**
- Use Redis for job status
- Cache language/dialect data

3. **File storage:**
- Use S3/Cloud Storage for outputs
- Implement cleanup cron jobs

4. **Monitoring:**
- Setup logging to file
- Use Sentry for error tracking
- Monitor with Prometheus

### Frontend

1. **CDN:**
- Serve static files from CDN
- Use CloudFlare or similar

2. **Compression:**
- Enable gzip/brotli in nginx
- Optimize images

3. **Caching:**
- Set proper cache headers
- Use service workers

## 📊 Monitoring

### Backend Monitoring

```bash
# PM2 monitoring
pm2 monit

# Logs
pm2 logs souldub-backend

# Status
pm2 status
```

### System Monitoring

```bash
# Install monitoring tools
sudo apt install htop iotop nethogs

# Check resources
htop
df -h
free -m
```

### Application Logs

```bash
# Backend logs
tail -f backend/app.log

# Nginx logs
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log
```

## 🔄 Updates & Maintenance

### Update Application

```bash
# Pull latest code
git pull

# Update backend
cd backend
source venv/bin/activate
pip install -r requirements.txt
pm2 restart souldub-backend

# Update frontend
cd ../frontend
npm install
npm run build
```

### Backup

```bash
# Backup script
#!/bin/bash
DATE=$(date +%Y%m%d)
tar -czf souldub-backup-$DATE.tar.gz \
  backend/.env \
  backend/outputs \
  frontend/dist

# Upload to S3 or similar
```

### Cleanup

```bash
# Clean old uploads (older than 7 days)
find backend/uploads -type f -mtime +7 -delete

# Clean old outputs (older than 30 days)
find backend/outputs -type f -mtime +30 -delete
```

## 🔐 Security Best Practices

1. **Environment Variables:**
   - Never commit `.env` files
   - Use secrets management (AWS Secrets Manager, etc.)

2. **Firewall:**
   - Only open necessary ports
   - Use fail2ban for SSH protection

3. **Updates:**
   - Keep system packages updated
   - Update dependencies regularly

4. **HTTPS:**
   - Always use SSL in production
   - Redirect HTTP to HTTPS

5. **Rate Limiting:**
   - Implement API rate limiting
   - Use nginx rate limiting

## 📞 Support

For deployment issues:
- Check logs first
- Verify all dependencies installed
- Ensure Modal apps are accessible
- Test API keys separately

## 🎉 Post-Deployment

After successful deployment:
- [ ] Test video upload
- [ ] Verify processing works
- [ ] Check download functionality
- [ ] Monitor resource usage
- [ ] Setup automated backups
- [ ] Configure monitoring alerts

Your SoulDub instance is now live! 🚀

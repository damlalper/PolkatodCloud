# SFNS Setup Guide - Step by Step

This guide will walk you through setting up the Smart Failover Node System from scratch.

## Table of Contents
1. [Prerequisites Installation](#prerequisites-installation)
2. [Project Setup](#project-setup)
3. [Database Configuration](#database-configuration)
4. [Polkadot Node Setup](#polkadot-node-setup)
5. [Running the Application](#running-the-application)
6. [Verification](#verification)

## Prerequisites Installation

### Windows

1. **Install Node.js**
   - Download from https://nodejs.org/ (v18 or higher)
   - Run installer and follow instructions
   - Verify: `node --version` and `npm --version`

2. **Install PostgreSQL**
   - Download from https://www.postgresql.org/download/windows/
   - Run installer, remember your password
   - Default port: 5432
   - Verify: `psql --version`

3. **Install Git**
   - Download from https://git-scm.com/download/win
   - Run installer with default settings

4. **Install Docker (Optional)**
   - Download from https://www.docker.com/products/docker-desktop
   - Install and start Docker Desktop

### macOS

```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node

# Install PostgreSQL
brew install postgresql@14
brew services start postgresql@14

# Install Docker Desktop
# Download from https://www.docker.com/products/docker-desktop
```

### Linux (Ubuntu/Debian)

```bash
# Update package list
sudo apt update

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo apt install docker-compose
```

## Project Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-username/SFNS-PolkatodCloud.git
cd SFNS-PolkatodCloud
```

### Step 2: Install Dependencies

**Option A: Automatic Setup (Recommended)**

```bash
# On Linux/macOS
chmod +x scripts/setup.sh
./scripts/setup.sh

# On Windows (use Git Bash or WSL)
bash scripts/setup.sh
```

**Option B: Manual Setup**

```bash
# Install backend dependencies
cd backend
npm install
cp .env.example .env

# Install frontend dependencies
cd ../frontend
npm install

# Go back to root
cd ..
```

## Database Configuration

### Method 1: Docker (Easiest)

```bash
docker run --name sfns-postgres \
  -e POSTGRES_DB=sfns_db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  -d postgres:16-alpine
```

### Method 2: Local PostgreSQL

**On Linux/macOS:**

```bash
# Switch to postgres user
sudo -u postgres psql

# In psql prompt:
CREATE DATABASE sfns_db;
CREATE USER sfns_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE sfns_db TO sfns_user;
\q
```

**On Windows:**

```cmd
# Open Command Prompt as Administrator
psql -U postgres

# In psql prompt:
CREATE DATABASE sfns_db;
\q
```

### Step 3: Configure Backend Environment

Edit `backend/.env`:

```env
# Database (adjust if using different credentials)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=sfns_db
DB_USER=postgres
DB_PASSWORD=postgres

# JWT Secret (change this!)
JWT_SECRET=my_super_secret_jwt_key_change_in_production

# Polkadot Node (will configure next)
POLKADOT_WS_ENDPOINT=ws://127.0.0.1:9944

# Alert thresholds
CPU_THRESHOLD=80
MEMORY_THRESHOLD=85
MIN_PEER_COUNT=3

# Server
PORT=5000
NODE_ENV=development
```

## Polkadot Node Setup

You have 3 options for running a Polkadot node:

### Option 1: Substrate Node Template (Recommended for Development)

```bash
# Clone the template
git clone https://github.com/substrate-developer-hub/substrate-node-template
cd substrate-node-template

# Build (this takes 10-30 minutes)
cargo build --release

# Run in development mode
./target/release/node-template --dev --ws-external --rpc-external

# Node will be available at:
# - WebSocket: ws://127.0.0.1:9944
# - HTTP RPC: http://127.0.0.1:9933
```

**Keep this terminal open!** The node needs to keep running.

### Option 2: Docker Polkadot Node

```bash
docker run -p 9944:9944 -p 9933:9933 parity/polkadot:latest \
  --dev --ws-external --rpc-external --rpc-cors=all
```

### Option 3: Public Testnet (No local node needed)

Edit `backend/.env`:
```env
POLKADOT_WS_ENDPOINT=wss://westend-rpc.polkadot.io
```

No local node required with this option!

## Running the Application

### Method 1: Docker Compose (Easiest)

```bash
# From project root
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

Access:
- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- PostgreSQL: localhost:5432

### Method 2: Development Mode (Manual)

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

**Terminal 3 - Polkadot Node:**
```bash
cd substrate-node-template
./target/release/node-template --dev --ws-external
```

## Verification

### 1. Check Backend

```bash
# Health check
curl http://localhost:5000/api/health

# Expected response:
# {"status":"ok","timestamp":"2024-..."}
```

### 2. Check Database Connection

```bash
# Connect to PostgreSQL
psql -h localhost -U postgres -d sfns_db

# List tables
\dt

# Expected tables:
# - nodes
# - node_metrics
# - telemetry_data
# - failure_events
# - failover_actions
# - alerts
# - predictions

\q
```

### 3. Check Polkadot Node

```bash
# Test RPC endpoint
curl -H "Content-Type: application/json" \
  -d '{"id":1, "jsonrpc":"2.0", "method": "system_health"}' \
  http://localhost:9933

# Expected response includes:
# {"jsonrpc":"2.0","result":{"peers":0,"isSyncing":false,...},...}
```

### 4. Access Frontend

Open browser to http://localhost:3000

You should see:
- Navigation bar with Dashboard, Nodes, Alerts, Failover
- Dashboard with statistics

### 5. Create First Node

**Using API:**
```bash
curl -X POST http://localhost:5000/api/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Test Node",
    "wsEndpoint": "ws://127.0.0.1:9944",
    "type": "relay",
    "isStandby": false
  }'
```

**Using Frontend:**
1. Go to http://localhost:3000/nodes
2. Click "Add Node"
3. Fill in the form
4. Click "Save"

### 6. Verify Monitoring

After adding a node:

1. Check backend logs:
```bash
# If running manually
# Look at the terminal running backend

# If using Docker
docker-compose logs -f backend
```

You should see:
- "Connecting to node: My Test Node..."
- "Successfully connected to node: My Test Node"
- "Started monitoring for node: My Test Node"

2. Check database for metrics:
```bash
psql -h localhost -U postgres -d sfns_db
SELECT * FROM node_metrics ORDER BY timestamp DESC LIMIT 5;
```

3. View in dashboard:
- Go to http://localhost:3000
- You should see the node listed
- Metrics should update every 5 seconds

## Troubleshooting

### Backend doesn't start

**Error: "Cannot connect to database"**
```bash
# Check PostgreSQL is running
pg_isready -h localhost -p 5432

# On Linux/macOS, start PostgreSQL
sudo systemctl start postgresql

# On macOS with Homebrew
brew services start postgresql@14

# Check credentials in backend/.env
```

**Error: "Port 5000 already in use"**
```bash
# Find what's using port 5000
# On Linux/macOS:
lsof -i :5000

# On Windows:
netstat -ano | findstr :5000

# Either kill that process or change PORT in backend/.env
```

### Cannot connect to Polkadot node

**Error: "Connection refused"**
```bash
# Verify node is running
curl http://localhost:9933

# Check node is accepting WebSocket connections
wscat -c ws://localhost:9944
# (Install wscat: npm install -g wscat)

# If using Substrate node template, ensure you used:
--ws-external --rpc-external
```

### Frontend shows errors

**Error: "Cannot reach backend"**
```bash
# Verify backend is running
curl http://localhost:5000/api/health

# Check VITE_API_URL in frontend/.env (if it exists)
# Should be: http://localhost:5000/api
```

**Build errors:**
```bash
# Clear cache and reinstall
cd frontend
rm -rf node_modules package-lock.json
npm install
```

### Database migrations fail

```bash
# Drop and recreate database
psql -U postgres
DROP DATABASE IF EXISTS sfns_db;
CREATE DATABASE sfns_db;
\q

# Restart backend - tables will be created automatically
```

## Next Steps

1. **Add more nodes:** Create standby nodes, parachain nodes
2. **Test failover:** Simulate node failures
3. **Configure alerts:** Adjust thresholds in backend/.env
4. **Explore API:** Check README.md for API documentation

## Getting Help

- Check backend logs: `tail -f backend/logs/combined.log`
- Check browser console for frontend errors
- Review README.md for more detailed information
- Open an issue on GitHub

## Quick Command Reference

```bash
# Start with Docker
docker-compose up -d

# Stop Docker services
docker-compose down

# Start backend (development)
cd backend && npm run dev

# Start frontend (development)
cd frontend && npm run dev

# Check logs
docker-compose logs -f
tail -f backend/logs/combined.log

# Database access
psql -h localhost -U postgres -d sfns_db

# Test API
curl http://localhost:5000/api/health
```

---

**You're all set! Happy monitoring!** 🚀

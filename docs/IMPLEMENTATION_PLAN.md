# SFNS Implementation Plan - Complete Guide

This document provides a comprehensive step-by-step plan for implementing and demonstrating the Smart Failover Node System for the hackathon.

## Project Status: ✅ READY TO BUILD

All code has been scaffolded and is ready for implementation. Follow this guide to get started.

## Phase 1: Initial Setup (30 minutes)

### 1.1 Install Dependencies

```bash
# Navigate to project root
cd SFNS-PolkatodCloud

# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 1.2 Setup Database

**Option A: Docker (Fastest)**
```bash
docker run --name sfns-postgres \
  -e POSTGRES_DB=sfns_db \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  -d postgres:16-alpine
```

**Option B: Local PostgreSQL**
```bash
# Create database
psql -U postgres -c "CREATE DATABASE sfns_db;"
```

### 1.3 Configure Environment

```bash
# Copy environment file
cd backend
cp .env.example .env

# Edit .env with your settings
# Minimum required:
# - DB_HOST=localhost
# - DB_PASSWORD=postgres
# - JWT_SECRET=your-secret-key
# - POLKADOT_WS_ENDPOINT=ws://127.0.0.1:9944
```

## Phase 2: Backend Development (2-3 hours)

### 2.1 Core Services Already Implemented ✅

The following services are ready:

- **PolkadotService** (`backend/src/services/polkadot.service.ts`)
  - Connects to Polkadot nodes
  - Collects telemetry data
  - Manages node connections

- **MetricsService** (`backend/src/services/metrics.service.ts`)
  - Collects system metrics (CPU, RAM, disk)
  - Aggregates blockchain metrics

- **MonitoringService** (`backend/src/services/monitoring.service.ts`)
  - Periodic health checks
  - Threshold-based alerts
  - Failure detection

- **FailoverService** (`backend/src/services/failover.service.ts`)
  - Automated restart logic
  - Standby node switching
  - Cross-chain failover

- **WebSocketService** (`backend/src/services/websocket.service.ts`)
  - Real-time updates to dashboard

### 2.2 Start Backend

```bash
cd backend
npm run dev
```

Expected output:
```
Server is running on port 5000
Database initialized successfully
WebSocket server initialized
```

### 2.3 Test Backend API

```bash
# Health check
curl http://localhost:5000/api/health

# Create a test node
curl -X POST http://localhost:5000/api/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Relay Node",
    "wsEndpoint": "ws://127.0.0.1:9944",
    "type": "relay",
    "isStandby": false
  }'
```

## Phase 3: Frontend Development (1-2 hours)

### 3.1 Components Already Implemented ✅

The following components are ready:

- **Layout** (`frontend/src/components/Layout.tsx`)
  - Navigation bar
  - Page structure

- **Dashboard** (`frontend/src/pages/Dashboard.tsx`)
  - Overview statistics
  - Node list
  - Real-time updates

- **API Service** (`frontend/src/services/api.ts`)
  - REST API client
  - All endpoint methods

- **WebSocket Service** (`frontend/src/services/websocket.ts`)
  - Real-time connection
  - Event handling

### 3.2 Start Frontend

```bash
cd frontend
npm run dev
```

Access dashboard at: http://localhost:3000

### 3.3 Enhance Frontend (Optional)

Add more detailed components:

**NodeCard Component** - Display individual node metrics
**AlertList Component** - Show active alerts
**FailoverTimeline** - Visualize failover history
**MetricsChart** - Graph metrics over time using recharts

## Phase 4: Polkadot Node Setup (15-30 minutes)

### Option 1: Substrate Development Node (Recommended)

```bash
# Clone template
git clone https://github.com/substrate-developer-hub/substrate-node-template
cd substrate-node-template

# Build (takes 10-30 minutes)
cargo build --release

# Run in dev mode
./target/release/node-template \
  --dev \
  --ws-external \
  --rpc-external \
  --ws-port 9944 \
  --rpc-port 9933
```

### Option 2: Docker Node

```bash
docker run -p 9944:9944 -p 9933:9933 \
  parity/polkadot:latest \
  --dev --ws-external --rpc-external
```

### Option 3: Public Testnet

Update `backend/.env`:
```env
POLKADOT_WS_ENDPOINT=wss://westend-rpc.polkadot.io
```

## Phase 5: Testing & Demo Preparation (1-2 hours)

### 5.1 Add Test Nodes

```bash
# Add primary relay node
curl -X POST http://localhost:5000/api/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Relay Node Primary",
    "wsEndpoint": "ws://127.0.0.1:9944",
    "type": "relay",
    "isStandby": false
  }'

# Add standby node
curl -X POST http://localhost:5000/api/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Relay Node Standby",
    "wsEndpoint": "ws://127.0.0.1:9945",
    "type": "relay",
    "isStandby": true
  }'
```

### 5.2 Verify Monitoring

Check the dashboard:
1. Navigate to http://localhost:3000
2. Verify nodes appear in the list
3. Check metrics are updating every 5 seconds
4. Verify WebSocket connection (check browser console)

### 5.3 Test Failure Detection

**Method 1: Stop Node**
```bash
# Find and stop the node process
pkill -f node-template
```

**Method 2: Simulate High CPU**
```bash
# Linux
stress --cpu 4 --timeout 60s

# macOS
yes > /dev/null &  # (then use: killall yes)
```

**Method 3: Block Network**
```bash
# Linux (requires sudo)
sudo iptables -A INPUT -p tcp --dport 9944 -j DROP
# Restore: sudo iptables -D INPUT -p tcp --dport 9944 -j DROP
```

### 5.4 Observe Failover

After triggering failure:

1. **Check Alerts**
   - Dashboard should show new alerts
   - Severity based on failure type

2. **Monitor Logs**
   ```bash
   tail -f backend/logs/combined.log
   ```

3. **Verify Failover Action**
   - Check Failover History page
   - Verify restart or standby switch occurred

4. **Check Database**
   ```bash
   psql -h localhost -U postgres -d sfns_db

   -- View recent alerts
   SELECT * FROM alerts ORDER BY timestamp DESC LIMIT 5;

   -- View failover actions
   SELECT * FROM failover_actions ORDER BY timestamp DESC LIMIT 5;
   ```

## Phase 6: Demo Preparation (1 hour)

### 6.1 Demo Script (8 minutes total)

**Minute 1: Introduction**
- Show dashboard overview
- Explain the problem: validator downtime costs money and hurts network
- Introduce SFNS solution

**Minutes 2-3: Live Monitoring**
- Show real-time metrics updating
- Point out key metrics: CPU, memory, peers, block height
- Explain threshold-based alerting

**Minutes 4-6: Failure Simulation**
- Stop Polkadot node (or simulate high load)
- Show alert appearing immediately
- Demonstrate automated restart
- Show failover to standby if restart fails

**Minute 7: Cross-Chain Capability**
- Explain cross-chain failover concept
- Show how parachain failures can failover to other parachains
- Display failover history with different action types

**Minute 8: Technical Highlights**
- Show code architecture
- Highlight Polkadot.js API integration
- Discuss WebSocket real-time updates
- Mention security features (JWT, rate limiting)

### 6.2 Prepare Talking Points

**Technical Depth:**
- Polkadot.js API for node communication
- PostgreSQL for persistent storage
- WebSocket for real-time updates
- Threshold-based and ML-ready prediction
- Automated failover strategies

**Innovation:**
- First comprehensive failover system for Polkadot
- Cross-chain awareness
- Predictive capabilities
- User-friendly dashboard

**Impact:**
- Reduces validator downtime
- Improves network reliability
- Saves money for validators
- Enhances user trust

### 6.3 Recording the Demo

**Preparation:**
1. Clear browser history/cache
2. Restart all services
3. Add 2-3 test nodes
4. Have Polkadot node running
5. Open dashboard in fullscreen

**Recording Tips:**
1. Use screen recording software (OBS, QuickTime, etc.)
2. Record at 1920x1080 resolution
3. Enable microphone for narration
4. Practice once before final recording

**Backup Plan:**
- Record multiple takes
- Have screenshots ready
- Prepare slide deck as fallback

## Phase 7: Documentation & Submission (1 hour)

### 7.1 Code Documentation

Ensure all files have comments:

```typescript
/**
 * Monitors Polkadot nodes for failures and triggers automated failover
 *
 * @class MonitoringService
 * @description Provides continuous health monitoring with configurable thresholds
 */
```

### 7.2 Create Presentation Slides

**Slide Outline:**
1. Title: Smart Failover Node System
2. Problem: Validator node downtime
3. Solution: Automated monitoring & failover
4. Architecture diagram
5. Key features
6. Technical implementation
7. Demo screenshots
8. Impact & future work
9. Thank you + Q&A

### 7.3 Submission Checklist

- [ ] README.md complete
- [ ] Code well-commented
- [ ] All dependencies listed
- [ ] Setup instructions tested
- [ ] Demo video recorded (< 5 minutes)
- [ ] Screenshots added
- [ ] GitHub repository public
- [ ] All documentation in docs/ folder

### 7.4 Repository Structure

```
SFNS-PolkatodCloud/
├── README.md                 ✅ Main documentation
├── docs/
│   ├── prd.md               ✅ Product requirements
│   ├── SETUP_GUIDE.md       ✅ Setup instructions
│   ├── IMPLEMENTATION_PLAN.md ✅ This file
│   └── demo-plan.md         ✅ Demo script
├── backend/                  ✅ Complete implementation
├── frontend/                 ✅ Complete implementation
├── docker-compose.yml        ✅ Docker configuration
└── scripts/                  ✅ Setup scripts
```

## Phase 8: Optional Enhancements

If you have extra time:

### 8.1 ML Prediction Model (2-3 hours)

Add TensorFlow.js prediction:

```bash
cd backend
npm install @tensorflow/tfjs-node
```

Create `backend/src/services/prediction.service.ts`:
- Train simple model on historical metrics
- Predict failure probability
- Trigger proactive alerts

### 8.2 Advanced Dashboard Features (2-3 hours)

- **Metrics Charts**: Use recharts for time-series visualization
- **Alert Management**: Bulk acknowledge, filtering
- **Node Management UI**: Add/edit/delete nodes from dashboard
- **Failover Controls**: Manual failover trigger

### 8.3 Additional Testing (1 hour)

- Unit tests with Jest
- Integration tests for API endpoints
- E2E tests with Playwright

## Timeline Summary

| Phase | Time | Status |
|-------|------|--------|
| Initial Setup | 30 min | Ready |
| Backend Development | 2-3 hrs | Complete |
| Frontend Development | 1-2 hrs | Complete |
| Polkadot Node Setup | 15-30 min | Instructions ready |
| Testing & Demo Prep | 1-2 hrs | Scripts ready |
| Demo Preparation | 1 hr | Guide ready |
| Documentation | 1 hr | Templates ready |
| **TOTAL** | **6-10 hrs** | **READY TO START** |

## Troubleshooting Common Issues

### Issue: Backend won't start

**Solution:**
```bash
# Check PostgreSQL
pg_isready -h localhost -p 5432

# Check port availability
lsof -i :5000  # macOS/Linux
netstat -ano | findstr :5000  # Windows

# Check environment
cat backend/.env
```

### Issue: Frontend can't reach backend

**Solution:**
```bash
# Verify backend is running
curl http://localhost:5000/api/health

# Check frontend proxy in vite.config.ts
# Ensure it points to http://localhost:5000
```

### Issue: Can't connect to Polkadot node

**Solution:**
```bash
# Test node connection
curl -H "Content-Type: application/json" \
  -d '{"id":1, "jsonrpc":"2.0", "method": "system_health"}' \
  http://localhost:9933

# Verify WebSocket
wscat -c ws://localhost:9944
```

## Next Actions

1. **Immediate**: Run setup script
   ```bash
   chmod +x scripts/setup.sh
   ./scripts/setup.sh
   ```

2. **Start Development**:
   ```bash
   # Terminal 1
   cd backend && npm run dev

   # Terminal 2
   cd frontend && npm run dev

   # Terminal 3
   # Start Polkadot node
   ```

3. **Test Everything**: Follow Phase 5 testing steps

4. **Prepare Demo**: Follow Phase 6 demo preparation

5. **Submit**: Complete Phase 7 submission checklist

## Resources

- [Polkadot.js API Docs](https://polkadot.js.org/docs/)
- [Substrate Developer Hub](https://substrate.dev/)
- [Polkadot Wiki](https://wiki.polkadot.network/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [React Documentation](https://react.dev/)

## Support

If you encounter issues:

1. Check this guide's troubleshooting section
2. Review SETUP_GUIDE.md for detailed steps
3. Check backend logs: `tail -f backend/logs/combined.log`
4. Check browser console for frontend errors
5. Verify all services are running

---

**Ready to build! Let's create an amazing hackathon project! 🚀**

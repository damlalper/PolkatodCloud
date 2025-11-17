# SFNS API Documentation
## Smart Failover Node System - REST API Reference

**Base URL:** `http://localhost:5000/api`
**Version:** 1.0.0
**Protocol:** HTTP/1.1
**Response Format:** JSON

---

## Table of Contents
1. [Authentication](#authentication)
2. [Health Check](#health-check)
3. [Nodes Management](#nodes-management)
4. [Metrics & Monitoring](#metrics--monitoring)
5. [Alerts](#alerts)
6. [Failover](#failover)
7. [Predictions](#predictions-ml)
8. [WebSocket](#websocket)
9. [Error Handling](#error-handling)

---

## Authentication

### Overview
SFNS uses JWT (JSON Web Token) for authentication. Include the token in the `Authorization` header for protected endpoints.

### Headers
```
Authorization: Bearer <your_jwt_token>
Content-Type: application/json
```

### Getting a Token
*Note: Authentication is optional in demo mode*

```http
POST /api/auth/login
```

**Request Body:**
```json
{
  "username": "admin",
  "password": "your_password"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": "7d"
}
```

---

## Health Check

### Check API Health
Get the current status of the SFNS API server.

```http
GET /api/health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Nodes Management

### List All Nodes
Retrieve a list of all registered blockchain nodes.

```http
GET /api/nodes
```

**Query Parameters:**
- `type` (optional): Filter by node type (`relay` | `parachain`)
- `isStandby` (optional): Filter by standby status (`true` | `false`)
- `limit` (optional): Limit results (default: 100)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "nodes": [
    {
      "id": "node-1",
      "name": "Primary Relay Node",
      "wsEndpoint": "ws://localhost:9944",
      "type": "relay",
      "isStandby": false,
      "parachainId": null,
      "status": "healthy",
      "createdAt": "2024-01-15T08:00:00.000Z",
      "updatedAt": "2024-01-15T10:00:00.000Z"
    },
    {
      "id": "node-3",
      "name": "Parachain Collator 1000",
      "wsEndpoint": "ws://localhost:9946",
      "type": "parachain",
      "isStandby": false,
      "parachainId": 1000,
      "status": "warning",
      "createdAt": "2024-01-15T08:00:00.000Z",
      "updatedAt": "2024-01-15T10:00:00.000Z"
    }
  ],
  "total": 5
}
```

---

### Get Node by ID
Retrieve detailed information about a specific node.

```http
GET /api/nodes/:id
```

**Path Parameters:**
- `id` (required): The unique node identifier

**Response:**
```json
{
  "success": true,
  "node": {
    "id": "node-1",
    "name": "Primary Relay Node",
    "wsEndpoint": "ws://localhost:9944",
    "type": "relay",
    "isStandby": false,
    "parachainId": null,
    "status": "healthy",
    "lastHealthCheck": "2024-01-15T10:29:45.000Z",
    "createdAt": "2024-01-15T08:00:00.000Z",
    "updatedAt": "2024-01-15T10:00:00.000Z"
  }
}
```

---

### Create New Node
Register a new blockchain node for monitoring.

```http
POST /api/nodes
```

**Request Body:**
```json
{
  "name": "My Validator Node",
  "wsEndpoint": "ws://192.168.1.100:9944",
  "type": "relay",
  "isStandby": false,
  "parachainId": null
}
```

**Response:**
```json
{
  "success": true,
  "node": {
    "id": "node-6",
    "name": "My Validator Node",
    "wsEndpoint": "ws://192.168.1.100:9944",
    "type": "relay",
    "isStandby": false,
    "parachainId": null,
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

### Update Node
Update an existing node's configuration.

```http
PUT /api/nodes/:id
```

**Path Parameters:**
- `id` (required): The node identifier

**Request Body:**
```json
{
  "name": "Updated Node Name",
  "isStandby": true
}
```

**Response:**
```json
{
  "success": true,
  "node": {
    "id": "node-6",
    "name": "Updated Node Name",
    "wsEndpoint": "ws://192.168.1.100:9944",
    "type": "relay",
    "isStandby": true,
    "updatedAt": "2024-01-15T10:35:00.000Z"
  }
}
```

---

### Delete Node
Remove a node from the system.

```http
DELETE /api/nodes/:id
```

**Path Parameters:**
- `id` (required): The node identifier

**Response:**
```json
{
  "success": true,
  "message": "Node deleted successfully"
}
```

---

## Metrics & Monitoring

### Get Node Health
Check the current health status of a node.

```http
GET /api/nodes/:id/health
```

**Response:**
```json
{
  "success": true,
  "health": {
    "nodeId": "node-1",
    "isHealthy": true,
    "isSyncing": false,
    "peers": 28,
    "blockHeight": 1250500,
    "finalizedBlock": 1250496,
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

---

### Get Node Metrics
Retrieve detailed metrics for a node.

```http
GET /api/nodes/:id/metrics
```

**Query Parameters:**
- `limit` (optional): Number of metrics to return (default: 50)
- `startTime` (optional): Start timestamp (ISO 8601)
- `endTime` (optional): End timestamp (ISO 8601)

**Response:**
```json
{
  "success": true,
  "metrics": [
    {
      "nodeId": "node-1",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "cpuUsage": 52.3,
      "memoryUsage": 65.2,
      "diskUsage": 78.7,
      "networkLatency": 158,
      "peerCount": 27,
      "blockHeight": 1250500,
      "finalizedBlock": 1250496,
      "syncStatus": true
    },
    {
      "nodeId": "node-1",
      "timestamp": "2024-01-15T10:29:30.000Z",
      "cpuUsage": 48.1,
      "memoryUsage": 63.1,
      "diskUsage": 78.6,
      "networkLatency": 152,
      "peerCount": 26,
      "blockHeight": 1250475,
      "finalizedBlock": 1250471,
      "syncStatus": true
    }
  ]
}
```

---

### Start Monitoring
Begin monitoring a node (automatic metrics collection).

```http
POST /api/nodes/:id/start-monitoring
```

**Response:**
```json
{
  "success": true,
  "message": "Monitoring started for node node-1"
}
```

---

### Stop Monitoring
Stop monitoring a node.

```http
POST /api/nodes/:id/stop-monitoring
```

**Response:**
```json
{
  "success": true,
  "message": "Monitoring stopped for node node-1"
}
```

---

## Alerts

### List All Alerts
Retrieve all system alerts.

```http
GET /api/alerts
```

**Query Parameters:**
- `severity` (optional): Filter by severity (`low` | `medium` | `high` | `critical`)
- `acknowledged` (optional): Filter by acknowledgment status (`true` | `false`)
- `nodeId` (optional): Filter by node ID
- `limit` (optional): Limit results (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "alerts": [
    {
      "id": "alert-4",
      "nodeId": "node-1",
      "timestamp": "2024-01-15T10:25:00.000Z",
      "type": "HIGH_LATENCY",
      "severity": "medium",
      "message": "Network latency increased",
      "acknowledged": false,
      "createdAt": "2024-01-15T10:25:00.000Z"
    },
    {
      "id": "alert-3",
      "nodeId": "node-3",
      "timestamp": "2024-01-15T10:20:00.000Z",
      "type": "LOW_PEERS",
      "severity": "medium",
      "message": "Low peer count detected",
      "acknowledged": false,
      "createdAt": "2024-01-15T10:20:00.000Z"
    }
  ],
  "total": 4
}
```

---

### Get Alert by ID
Retrieve details of a specific alert.

```http
GET /api/alerts/:id
```

**Response:**
```json
{
  "success": true,
  "alert": {
    "id": "alert-4",
    "nodeId": "node-1",
    "timestamp": "2024-01-15T10:25:00.000Z",
    "type": "HIGH_LATENCY",
    "severity": "medium",
    "message": "Network latency increased to 245ms",
    "acknowledged": false,
    "acknowledgedBy": null,
    "acknowledgedAt": null,
    "createdAt": "2024-01-15T10:25:00.000Z"
  }
}
```

---

### Get Alert Statistics
Retrieve aggregated statistics about alerts.

```http
GET /api/alerts/stats
```

**Response:**
```json
{
  "success": true,
  "stats": {
    "total": 42,
    "bySeverity": {
      "critical": 3,
      "high": 8,
      "medium": 18,
      "low": 13
    },
    "acknowledged": 30,
    "unacknowledged": 12,
    "last24Hours": 15
  }
}
```

---

### Acknowledge Alert
Mark an alert as acknowledged.

```http
POST /api/alerts/:id/acknowledge
```

**Response:**
```json
{
  "success": true,
  "message": "Alert acknowledged",
  "alert": {
    "id": "alert-4",
    "acknowledged": true,
    "acknowledgedAt": "2024-01-15T10:35:00.000Z"
  }
}
```

---

### Acknowledge Multiple Alerts
Acknowledge multiple alerts at once.

```http
POST /api/alerts/acknowledge-multiple
```

**Request Body:**
```json
{
  "alertIds": ["alert-1", "alert-2", "alert-3"]
}
```

**Response:**
```json
{
  "success": true,
  "acknowledged": 3,
  "failed": 0
}
```

---

### Delete Alert
Delete a specific alert.

```http
DELETE /api/alerts/:id
```

**Response:**
```json
{
  "success": true,
  "message": "Alert deleted successfully"
}
```

---

## Failover

### Get Failover History
Retrieve the history of failover actions.

```http
GET /api/failover/history
```

**Query Parameters:**
- `nodeId` (optional): Filter by source node ID
- `action` (optional): Filter by action type
- `success` (optional): Filter by success status
- `limit` (optional): Limit results (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "history": [
    {
      "id": "failover-2",
      "eventId": "event-2",
      "timestamp": "2024-01-15T09:00:00.000Z",
      "action": "switch_standby",
      "sourceNodeId": "node-1",
      "targetNodeId": "node-2",
      "success": true,
      "duration": 12000,
      "details": "Switched to standby node successfully",
      "createdAt": "2024-01-15T09:00:00.000Z"
    },
    {
      "id": "failover-1",
      "eventId": "event-1",
      "timestamp": "2024-01-15T08:00:00.000Z",
      "action": "restart",
      "sourceNodeId": "node-1",
      "targetNodeId": null,
      "success": true,
      "duration": 45000,
      "details": "Node restarted successfully",
      "createdAt": "2024-01-15T08:00:00.000Z"
    }
  ],
  "total": 3
}
```

---

### Get Failover Statistics
Retrieve aggregated failover statistics.

```http
GET /api/failover/stats
```

**Response:**
```json
{
  "success": true,
  "stats": {
    "totalFailovers": 25,
    "successfulFailovers": 24,
    "failedFailovers": 1,
    "successRate": 96.0,
    "averageDuration": 18500,
    "byAction": {
      "restart": 15,
      "switch_standby": 8,
      "cross_chain": 2
    },
    "last24Hours": 3
  }
}
```

---

### Trigger Manual Failover
Manually trigger a failover for a specific node.

```http
POST /api/failover/trigger
```

**Request Body:**
```json
{
  "nodeId": "node-1",
  "reason": "manual_maintenance",
  "strategy": "switch_standby"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Failover initiated",
  "action": {
    "id": "failover-26",
    "nodeId": "node-1",
    "strategy": "switch_standby",
    "status": "in_progress",
    "startedAt": "2024-01-15T10:40:00.000Z"
  }
}
```

---

### Get Failure Events
Retrieve the history of detected failure events.

```http
GET /api/failover/events
```

**Query Parameters:**
- `nodeId` (optional): Filter by node ID
- `resolved` (optional): Filter by resolution status
- `limit` (optional): Limit results (default: 50)

**Response:**
```json
{
  "success": true,
  "events": [
    {
      "id": "event-3",
      "nodeId": "node-3",
      "timestamp": "2024-01-15T09:55:00.000Z",
      "failureType": "low_peers",
      "severity": "medium",
      "details": "Peer count dropped below minimum threshold",
      "resolved": false,
      "createdAt": "2024-01-15T09:55:00.000Z"
    }
  ],
  "total": 3
}
```

---

## Predictions (ML)

### Get Predictions for Node
Retrieve ML failure predictions for a specific node.

```http
GET /api/predictions/:nodeId
```

**Query Parameters:**
- `limit` (optional): Number of predictions to return (default: 50)

**Response:**
```json
{
  "success": true,
  "predictions": [
    {
      "nodeId": "node-1",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "failureProbability": 0.72,
      "predictedFailureType": "CPU_OVERLOAD",
      "timeToFailure": 3600,
      "confidence": 0.85
    },
    {
      "nodeId": "node-1",
      "timestamp": "2024-01-15T10:00:00.000Z",
      "failureProbability": 0.68,
      "predictedFailureType": "MEMORY_OVERLOAD",
      "timeToFailure": 5400,
      "confidence": 0.78
    }
  ]
}
```

---

### Generate Prediction
Generate a new failure prediction for a node.

```http
POST /api/predictions/:nodeId/predict
```

**Response:**
```json
{
  "success": true,
  "prediction": {
    "nodeId": "node-1",
    "timestamp": "2024-01-15T10:40:00.000Z",
    "failureProbability": 0.74,
    "predictedFailureType": "CPU_OVERLOAD",
    "timeToFailure": 3200,
    "confidence": 0.87
  }
}
```

---

### Train ML Model
Initiate training for the ML prediction model.

```http
POST /api/predictions/train
```

**Request Body:**
```json
{
  "nodeId": "node-1",
  "failureType": "CPU_OVERLOAD"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Training started for CPU_OVERLOAD on node node-1. This may take several minutes."
}
```

---

### Get Prediction Statistics
Retrieve statistics about prediction accuracy.

```http
GET /api/predictions/stats
```

**Query Parameters:**
- `nodeId` (optional): Filter by node ID

**Response:**
```json
{
  "success": true,
  "stats": {
    "totalPredictions": 150,
    "accuratePredictions": 131,
    "falsePositives": 12,
    "falseNegatives": 7,
    "accuracy": 87.3,
    "recentPredictions": [...]
  }
}
```

---

## WebSocket

### Connection
Connect to the WebSocket server for real-time updates.

```
ws://localhost:5000
```

### Events

#### Subscribe to Node Updates
```json
{
  "event": "subscribe",
  "channel": "nodes",
  "nodeId": "node-1"
}
```

#### Node Metric Update
```json
{
  "event": "metric_update",
  "data": {
    "nodeId": "node-1",
    "metrics": {
      "cpuUsage": 55.2,
      "memoryUsage": 67.1,
      "timestamp": "2024-01-15T10:40:00.000Z"
    }
  }
}
```

#### New Alert
```json
{
  "event": "alert",
  "data": {
    "id": "alert-5",
    "nodeId": "node-1",
    "severity": "high",
    "message": "CPU usage exceeded 80%",
    "timestamp": "2024-01-15T10:40:00.000Z"
  }
}
```

#### Failover Started
```json
{
  "event": "failover_started",
  "data": {
    "nodeId": "node-1",
    "action": "restart",
    "timestamp": "2024-01-15T10:40:00.000Z"
  }
}
```

#### Failover Completed
```json
{
  "event": "failover_completed",
  "data": {
    "nodeId": "node-1",
    "action": "restart",
    "success": true,
    "duration": 15000,
    "timestamp": "2024-01-15T10:40:15.000Z"
  }
}
```

---

## Error Handling

### Error Response Format
All errors follow this structure:

```json
{
  "success": false,
  "error": "Error message describing what went wrong",
  "code": "ERROR_CODE",
  "details": {}
}
```

### HTTP Status Codes

| Code | Meaning | Description |
|------|---------|-------------|
| 200 | OK | Request succeeded |
| 201 | Created | Resource created successfully |
| 400 | Bad Request | Invalid request parameters |
| 401 | Unauthorized | Missing or invalid authentication |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource already exists |
| 422 | Unprocessable Entity | Validation error |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |
| 503 | Service Unavailable | Service temporarily unavailable |

### Common Error Codes

- `NODE_NOT_FOUND` - Requested node does not exist
- `INVALID_NODE_CONFIG` - Node configuration is invalid
- `CONNECTION_FAILED` - Failed to connect to blockchain node
- `MONITORING_ALREADY_ACTIVE` - Monitoring is already running
- `FAILOVER_IN_PROGRESS` - Failover is already in progress
- `INSUFFICIENT_DATA` - Not enough data for prediction
- `MODEL_NOT_TRAINED` - ML model not yet trained
- `RATE_LIMIT_EXCEEDED` - Too many requests

---

## Rate Limiting

- **Window**: 15 minutes
- **Max Requests**: 100 per window
- **Headers**:
  - `X-RateLimit-Limit`: Total requests allowed
  - `X-RateLimit-Remaining`: Requests remaining
  - `X-RateLimit-Reset`: Time when limit resets (Unix timestamp)

---

## Pagination

For endpoints that return lists:

**Query Parameters:**
- `limit`: Number of items per page (default: 50, max: 100)
- `offset`: Number of items to skip (default: 0)

**Response Metadata:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "total": 150,
    "limit": 50,
    "offset": 0,
    "hasMore": true
  }
}
```

---

## Examples

### cURL Examples

#### Create a Node
```bash
curl -X POST http://localhost:5000/api/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Relay Node",
    "wsEndpoint": "ws://localhost:9944",
    "type": "relay",
    "isStandby": false
  }'
```

#### Get Node Metrics
```bash
curl http://localhost:5000/api/nodes/node-1/metrics?limit=10
```

#### Trigger Failover
```bash
curl -X POST http://localhost:5000/api/failover/trigger \
  -H "Content-Type: application/json" \
  -d '{
    "nodeId": "node-1",
    "reason": "maintenance"
  }'
```

### JavaScript Examples

```javascript
// Fetch all nodes
const response = await fetch('http://localhost:5000/api/nodes');
const data = await response.json();
console.log(data.nodes);

// Create a new node
const newNode = await fetch('http://localhost:5000/api/nodes', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'My Node',
    wsEndpoint: 'ws://localhost:9944',
    type: 'relay',
    isStandby: false
  })
});

// WebSocket connection
const ws = new WebSocket('ws://localhost:5000');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Received:', data);
};

ws.send(JSON.stringify({
  event: 'subscribe',
  channel: 'nodes',
  nodeId: 'node-1'
}));
```

---

## Support

For API support and questions:
- **Documentation**: https://docs.sfns.io
- **GitHub Issues**: https://github.com/your-org/sfns/issues
- **Discord**: SFNS Community

---

**Last Updated**: 2024-01-15
**API Version**: 1.0.0

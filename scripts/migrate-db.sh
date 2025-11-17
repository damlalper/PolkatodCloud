#!/bin/bash

# Database Migration Script for SFNS

DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5432}
DB_USER=${DB_USER:-postgres}
DB_PASSWORD=${DB_PASSWORD:-postgres}
DB_NAME=${DB_NAME:-sfns_db}

echo "======================================"
echo "SFNS Database Migration"
echo "======================================"
echo "Host: $DB_HOST"
echo "Port: $DB_PORT"
echo "Database: $DB_NAME"
echo "User: $DB_USER"

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo "Error: PostgreSQL is not installed"
    exit 1
fi

# Create database if not exists
echo "Creating database if not exists..."
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -c "CREATE DATABASE $DB_NAME;" 2>/dev/null || true

# Run migrations
echo "Running migrations..."
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -d $DB_NAME -U $DB_USER << EOF

-- Nodes table
CREATE TABLE IF NOT EXISTS nodes (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    ws_endpoint VARCHAR(512) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('relay', 'parachain')),
    is_standby BOOLEAN DEFAULT false,
    parachain_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Node metrics table
CREATE TABLE IF NOT EXISTS node_metrics (
    id SERIAL PRIMARY KEY,
    node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    cpu_usage DECIMAL(5,2),
    memory_usage DECIMAL(5,2),
    disk_usage DECIMAL(5,2),
    network_latency INTEGER,
    peer_count INTEGER,
    block_height BIGINT,
    finalized_block BIGINT,
    sync_status BOOLEAN,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_node_metrics_timestamp
ON node_metrics(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_node_metrics_node_id
ON node_metrics(node_id);

-- Alerts table
CREATE TABLE IF NOT EXISTS alerts (
    id VARCHAR(255) PRIMARY KEY,
    node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    type VARCHAR(100),
    severity VARCHAR(50) CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    message TEXT,
    acknowledged BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alerts_node_id
ON alerts(node_id);

CREATE INDEX IF NOT EXISTS idx_alerts_severity
ON alerts(severity);

-- Failover actions table
CREATE TABLE IF NOT EXISTS failover_actions (
    id VARCHAR(255) PRIMARY KEY,
    event_id VARCHAR(255),
    timestamp TIMESTAMP NOT NULL,
    action VARCHAR(100),
    source_node_id VARCHAR(255) REFERENCES nodes(id),
    target_node_id VARCHAR(255) REFERENCES nodes(id),
    success BOOLEAN,
    duration INTEGER,
    details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_failover_actions_source
ON failover_actions(source_node_id);

CREATE INDEX IF NOT EXISTS idx_failover_actions_timestamp
ON failover_actions(timestamp DESC);

-- Failure events table
CREATE TABLE IF NOT EXISTS failure_events (
    id VARCHAR(255) PRIMARY KEY,
    node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    failure_type VARCHAR(100),
    severity VARCHAR(50),
    details TEXT,
    resolved BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_failure_events_node_id
ON failure_events(node_id);

CREATE INDEX IF NOT EXISTS idx_failure_events_severity
ON failure_events(severity);

-- Telemetry data table
CREATE TABLE IF NOT EXISTS telemetry_data (
    id SERIAL PRIMARY KEY,
    node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    peers INTEGER,
    txpool_size INTEGER,
    block_time INTEGER,
    finality_lag INTEGER,
    best_block BIGINT,
    finalized_block BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_telemetry_data_node_id
ON telemetry_data(node_id);

CREATE INDEX IF NOT EXISTS idx_telemetry_data_timestamp
ON telemetry_data(timestamp DESC);

-- Predictions table (for ML failure predictions)
CREATE TABLE IF NOT EXISTS predictions (
    id SERIAL PRIMARY KEY,
    node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    failure_probability DECIMAL(5,4) NOT NULL,
    predicted_failure_type VARCHAR(100),
    time_to_failure INTEGER,
    confidence DECIMAL(5,4),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_predictions_node_id
ON predictions(node_id);

CREATE INDEX IF NOT EXISTS idx_predictions_timestamp
ON predictions(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_predictions_probability
ON predictions(failure_probability DESC);

EOF

echo "======================================"
echo "Migration completed successfully!"
echo "======================================"

# Verify tables
echo -e "\nVerifying tables..."
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -d $DB_NAME -U $DB_USER -c "\dt"

echo -e "\nDone! Your database is ready."

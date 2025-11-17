#!/bin/bash

# Demo Data Seeding Script for SFNS

DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5432}
DB_USER=${DB_USER:-postgres}
DB_PASSWORD=${DB_PASSWORD:-postgres}
DB_NAME=${DB_NAME:-sfns_db}

echo "======================================"
echo "SFNS Database Seeding"
echo "======================================"

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo "Error: PostgreSQL is not installed"
    exit 1
fi

# Seed demo data
echo "Inserting demo data..."
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -d $DB_NAME -U $DB_USER << EOF

-- Clear existing data
DELETE FROM predictions;
DELETE FROM telemetry_data;
DELETE FROM alerts;
DELETE FROM failover_actions;
DELETE FROM failure_events;
DELETE FROM node_metrics;
DELETE FROM nodes;

-- Insert demo nodes
INSERT INTO nodes (id, name, ws_endpoint, type, is_standby, parachain_id) VALUES
('node-1', 'Primary Relay Node', 'ws://localhost:9944', 'relay', false, NULL),
('node-2', 'Backup Relay Node', 'ws://localhost:9945', 'relay', true, NULL),
('node-3', 'Parachain Collator 1000', 'ws://localhost:9946', 'parachain', false, 1000),
('node-4', 'Parachain Collator 2000', 'ws://localhost:9947', 'parachain', false, 2000),
('node-5', 'Standby Parachain 1000', 'ws://localhost:9948', 'parachain', true, 1000);

-- Insert demo metrics
INSERT INTO node_metrics 
(node_id, timestamp, cpu_usage, memory_usage, disk_usage, network_latency, peer_count, block_height, finalized_block, sync_status)
VALUES
('node-1', NOW() - INTERVAL '10 minutes', 45.2, 62.3, 78.5, 145, 25, 1250000, 1249950, true),
('node-1', NOW() - INTERVAL '5 minutes', 48.1, 63.1, 78.6, 152, 26, 1250025, 1249975, true),
('node-1', NOW(), 52.3, 65.2, 78.7, 158, 27, 1250050, 1250000, true),
('node-2', NOW(), 35.5, 51.2, 70.2, 142, 24, 1250045, 1249995, true),
('node-3', NOW(), 58.7, 72.1, 82.3, 165, 18, 850000, 849950, true);

-- Insert demo alerts
INSERT INTO alerts (id, node_id, timestamp, type, severity, message, acknowledged)
VALUES
('alert-1', 'node-1', NOW() - INTERVAL '30 minutes', 'HIGH_CPU', 'high', 'CPU usage exceeded 80%', true),
('alert-2', 'node-1', NOW() - INTERVAL '20 minutes', 'HIGH_MEMORY', 'high', 'Memory usage at 85%', false),
('alert-3', 'node-3', NOW() - INTERVAL '10 minutes', 'LOW_PEERS', 'medium', 'Low peer count detected', false),
('alert-4', 'node-1', NOW() - INTERVAL '5 minutes', 'HIGH_LATENCY', 'medium', 'Network latency increased', false);

-- Insert demo failover actions
INSERT INTO failover_actions 
(id, event_id, timestamp, action, source_node_id, target_node_id, success, duration, details)
VALUES
('failover-1', 'event-1', NOW() - INTERVAL '2 hours', 'restart', 'node-1', null, true, 45000, 'Node restarted successfully'),
('failover-2', 'event-2', NOW() - INTERVAL '1 hour', 'switch_standby', 'node-1', 'node-2', true, 12000, 'Switched to standby node'),
('failover-3', 'event-3', NOW() - INTERVAL '30 minutes', 'restart', 'node-3', null, false, 0, 'Failed to restart node after 3 attempts');

-- Insert demo failure events
INSERT INTO failure_events
(id, node_id, timestamp, failure_type, severity, details, resolved)
VALUES
('event-1', 'node-1', NOW() - INTERVAL '2 hours 5 minutes', 'high_cpu', 'high', 'CPU usage exceeded threshold of 80%', true),
('event-2', 'node-1', NOW() - INTERVAL '1 hour 5 minutes', 'disk_full', 'critical', 'Disk usage at 95%', true),
('event-3', 'node-3', NOW() - INTERVAL '35 minutes', 'low_peers', 'medium', 'Peer count dropped below minimum', false);

-- Insert demo telemetry data
INSERT INTO telemetry_data
(node_id, timestamp, peers, txpool_size, block_time, finality_lag, best_block, finalized_block)
VALUES
('node-1', NOW() - INTERVAL '30 minutes', 28, 45, 6000, 5, 1250100, 1250095),
('node-1', NOW() - INTERVAL '15 minutes', 27, 52, 6100, 6, 1250250, 1250244),
('node-1', NOW(), 29, 38, 5900, 4, 1250500, 1250496),
('node-3', NOW() - INTERVAL '20 minutes', 16, 25, 12000, 8, 850100, 850092),
('node-3', NOW(), 18, 30, 12100, 9, 850300, 850291);

-- Insert demo predictions (ML failure predictions)
INSERT INTO predictions
(node_id, timestamp, failure_probability, predicted_failure_type, time_to_failure, confidence)
VALUES
('node-1', NOW() - INTERVAL '1 hour', 0.72, 'CPU_OVERLOAD', 3600, 0.85),
('node-1', NOW() - INTERVAL '30 minutes', 0.68, 'MEMORY_OVERLOAD', 5400, 0.78),
('node-1', NOW(), 0.45, 'CPU_OVERLOAD', 7200, 0.62),
('node-3', NOW() - INTERVAL '45 minutes', 0.81, 'PEER_DISCONNECTION', 1800, 0.91),
('node-3', NOW() - INTERVAL '15 minutes', 0.76, 'SYNC_FAILURE', 2400, 0.87),
('node-4', NOW(), 0.35, 'NETWORK_LATENCY', 10800, 0.55);

EOF

echo "======================================"
echo "Demo data seeded successfully!"
echo "======================================"

# Verify data
echo -e "\nVerifying data:"
echo -e "\nNodes:"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -d $DB_NAME -U $DB_USER -c "SELECT id, name, type, is_standby FROM nodes;"

echo -e "\nRecent Alerts:"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -d $DB_NAME -U $DB_USER -c "SELECT id, node_id, severity, message FROM alerts ORDER BY timestamp DESC LIMIT 5;"

echo -e "\nFailover Actions:"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -d $DB_NAME -U $DB_USER -c "SELECT id, action, success FROM failover_actions;"

echo -e "\nDone! Your database is populated with demo data."

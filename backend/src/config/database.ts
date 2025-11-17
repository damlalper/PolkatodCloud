import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'sfns_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

export const query = async (text: string, params?: any[]) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Executed query', { text, duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
};

export const getClient = () => pool.connect();

export const initDatabase = async () => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // Nodes table
    await client.query(`
      CREATE TABLE IF NOT EXISTS nodes (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        ws_endpoint VARCHAR(512) NOT NULL,
        type VARCHAR(50) NOT NULL CHECK (type IN ('relay', 'parachain')),
        is_standby BOOLEAN DEFAULT false,
        parachain_id INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Node metrics table
    await client.query(`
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
      )
    `);

    // Create index on timestamp for faster queries
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_node_metrics_timestamp
      ON node_metrics(timestamp DESC)
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_node_metrics_node_id
      ON node_metrics(node_id)
    `);

    // Telemetry data table
    await client.query(`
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
      )
    `);

    // Failure events table
    await client.query(`
      CREATE TABLE IF NOT EXISTS failure_events (
        id VARCHAR(255) PRIMARY KEY,
        node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
        timestamp TIMESTAMP NOT NULL,
        failure_type VARCHAR(100) NOT NULL,
        severity VARCHAR(50) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
        details TEXT,
        resolved BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Failover actions table
    await client.query(`
      CREATE TABLE IF NOT EXISTS failover_actions (
        id VARCHAR(255) PRIMARY KEY,
        event_id VARCHAR(255) REFERENCES failure_events(id) ON DELETE CASCADE,
        timestamp TIMESTAMP NOT NULL,
        action VARCHAR(100) NOT NULL,
        source_node_id VARCHAR(255) REFERENCES nodes(id),
        target_node_id VARCHAR(255) REFERENCES nodes(id),
        success BOOLEAN NOT NULL,
        duration INTEGER,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Alerts table
    await client.query(`
      CREATE TABLE IF NOT EXISTS alerts (
        id VARCHAR(255) PRIMARY KEY,
        node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
        timestamp TIMESTAMP NOT NULL,
        type VARCHAR(100) NOT NULL,
        severity VARCHAR(50) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
        message TEXT NOT NULL,
        acknowledged BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Predictions table (for ML-based predictions)
    await client.query(`
      CREATE TABLE IF NOT EXISTS predictions (
        id SERIAL PRIMARY KEY,
        node_id VARCHAR(255) REFERENCES nodes(id) ON DELETE CASCADE,
        timestamp TIMESTAMP NOT NULL,
        failure_probability DECIMAL(5,4),
        predicted_failure_type VARCHAR(100),
        time_to_failure INTEGER,
        confidence DECIMAL(5,4),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query('COMMIT');
    console.log('Database tables initialized successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error initializing database:', error);
    throw error;
  } finally {
    client.release();
  }
};

export default pool;

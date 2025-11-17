import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import { NodeConfig, FailureEvent, FailureType, Alert, HealthCheckResult } from '../types';
import logger from '../config/logger';
import metricsService from './metrics.service';
import polkadotService from './polkadot.service';
import { query } from '../config/database';

export class MonitoringService {
  private monitoredNodes: Map<string, NodeConfig> = new Map();
  private monitoringJobs: Map<string, cron.ScheduledTask> = new Map();
  private thresholds = {
    cpu: parseInt(process.env.CPU_THRESHOLD || '80'),
    memory: parseInt(process.env.MEMORY_THRESHOLD || '85'),
    latency: parseInt(process.env.LATENCY_THRESHOLD_MS || '1000'),
    minPeers: parseInt(process.env.MIN_PEER_COUNT || '3'),
  };

  async startMonitoring(node: NodeConfig): Promise<void> {
    try {
      // Connect to the node
      await polkadotService.connectToNode(node);

      // Store node configuration
      this.monitoredNodes.set(node.id, node);

      // Save node to database
      await this.saveNodeToDb(node);

      // Start periodic monitoring
      const interval = process.env.TELEMETRY_INTERVAL_MS || '5000';
      const cronExpression = `*/${Math.floor(parseInt(interval) / 1000)} * * * * *`;

      const job = cron.schedule(cronExpression, async () => {
        await this.checkNodeHealth(node.id);
      });

      this.monitoringJobs.set(node.id, job);

      logger.info(`Started monitoring for node: ${node.name}`);
    } catch (error) {
      logger.error(`Failed to start monitoring for node ${node.name}:`, error);
      throw error;
    }
  }

  async stopMonitoring(nodeId: string): Promise<void> {
    try {
      const job = this.monitoringJobs.get(nodeId);
      if (job) {
        job.stop();
        this.monitoringJobs.delete(nodeId);
      }

      await polkadotService.disconnectNode(nodeId);
      this.monitoredNodes.delete(nodeId);

      logger.info(`Stopped monitoring for node: ${nodeId}`);
    } catch (error) {
      logger.error(`Error stopping monitoring for node ${nodeId}:`, error);
      throw error;
    }
  }

  async checkNodeHealth(nodeId: string): Promise<HealthCheckResult> {
    const node = this.monitoredNodes.get(nodeId);
    if (!node) {
      throw new Error(`Node ${nodeId} is not being monitored`);
    }

    const result: HealthCheckResult = {
      nodeId,
      healthy: true,
      checks: {
        apiConnection: false,
        peerCount: false,
        syncStatus: false,
        systemResources: false,
      },
      issues: [],
    };

    try {
      // Check API connection
      result.checks.apiConnection = polkadotService.isNodeConnected(nodeId);
      if (!result.checks.apiConnection) {
        result.healthy = false;
        result.issues.push('API connection lost');
        await this.createFailureEvent(nodeId, FailureType.NODE_CRASH, 'critical', 'Node API disconnected');
        return result;
      }

      // Collect metrics
      const metrics = await metricsService.collectNodeMetrics(nodeId);
      if (!metrics) {
        result.healthy = false;
        result.issues.push('Unable to collect metrics');
        return result;
      }

      // Save metrics to database
      await this.saveMetricsToDb(metrics);

      // Check peer count
      result.checks.peerCount = metrics.peerCount >= this.thresholds.minPeers;
      if (!result.checks.peerCount) {
        result.healthy = false;
        result.issues.push(`Low peer count: ${metrics.peerCount}`);
        await this.createAlert(
          nodeId,
          FailureType.PEER_DISCONNECTION,
          'medium',
          `Peer count below threshold: ${metrics.peerCount} < ${this.thresholds.minPeers}`
        );
      }

      // Check sync status
      result.checks.syncStatus = metrics.syncStatus;
      if (!result.checks.syncStatus) {
        result.healthy = false;
        result.issues.push('Node not synced');
        await this.createFailureEvent(nodeId, FailureType.SYNC_FAILURE, 'high', 'Node sync failed');
      }

      // Check system resources
      const resourceIssues: string[] = [];
      if (metrics.cpuUsage > this.thresholds.cpu) {
        resourceIssues.push(`CPU usage high: ${metrics.cpuUsage}%`);
        await this.createAlert(nodeId, FailureType.CPU_OVERLOAD, 'high', `CPU usage: ${metrics.cpuUsage}%`);
      }

      if (metrics.memoryUsage > this.thresholds.memory) {
        resourceIssues.push(`Memory usage high: ${metrics.memoryUsage}%`);
        await this.createAlert(nodeId, FailureType.MEMORY_OVERLOAD, 'high', `Memory usage: ${metrics.memoryUsage}%`);
      }

      if (metrics.networkLatency > this.thresholds.latency) {
        resourceIssues.push(`Network latency high: ${metrics.networkLatency}ms`);
        await this.createAlert(
          nodeId,
          FailureType.NETWORK_LATENCY,
          'medium',
          `Network latency: ${metrics.networkLatency}ms`
        );
      }

      result.checks.systemResources = resourceIssues.length === 0;
      if (!result.checks.systemResources) {
        result.healthy = false;
        result.issues.push(...resourceIssues);
      }

      // Check finality lag
      const finalityLag = metrics.blockHeight - metrics.finalizedBlock;
      if (finalityLag > 10) {
        result.healthy = false;
        result.issues.push(`Finality lag high: ${finalityLag} blocks`);
        await this.createAlert(
          nodeId,
          FailureType.FINALITY_LAG,
          'medium',
          `Finality lag: ${finalityLag} blocks`
        );
      }

      return result;
    } catch (error) {
      logger.error(`Error checking health for node ${nodeId}:`, error);
      result.healthy = false;
      result.issues.push('Health check failed');
      return result;
    }
  }

  private async saveNodeToDb(node: NodeConfig): Promise<void> {
    try {
      await query(
        `INSERT INTO nodes (id, name, ws_endpoint, type, is_standby, parachain_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE
         SET name = $2, ws_endpoint = $3, type = $4, is_standby = $5, parachain_id = $6, updated_at = CURRENT_TIMESTAMP`,
        [node.id, node.name, node.wsEndpoint, node.type, node.isStandby, node.parachainId]
      );
    } catch (error) {
      logger.error('Error saving node to database:', error);
    }
  }

  private async saveMetricsToDb(metrics: any): Promise<void> {
    try {
      await query(
        `INSERT INTO node_metrics
         (node_id, timestamp, cpu_usage, memory_usage, disk_usage, network_latency, peer_count, block_height, finalized_block, sync_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          metrics.nodeId,
          metrics.timestamp,
          metrics.cpuUsage,
          metrics.memoryUsage,
          metrics.diskUsage,
          metrics.networkLatency,
          metrics.peerCount,
          metrics.blockHeight,
          metrics.finalizedBlock,
          metrics.syncStatus,
        ]
      );
    } catch (error) {
      logger.error('Error saving metrics to database:', error);
    }
  }

  private async createFailureEvent(
    nodeId: string,
    failureType: FailureType,
    severity: 'low' | 'medium' | 'high' | 'critical',
    details: string
  ): Promise<FailureEvent> {
    const event: FailureEvent = {
      id: uuidv4(),
      nodeId,
      timestamp: new Date(),
      failureType,
      severity,
      details,
      resolved: false,
    };

    try {
      await query(
        `INSERT INTO failure_events (id, node_id, timestamp, failure_type, severity, details, resolved)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [event.id, event.nodeId, event.timestamp, event.failureType, event.severity, event.details, event.resolved]
      );

      logger.warn(`Failure event created: ${failureType} for node ${nodeId}`);
    } catch (error) {
      logger.error('Error creating failure event:', error);
    }

    return event;
  }

  private async createAlert(
    nodeId: string,
    type: FailureType,
    severity: 'low' | 'medium' | 'high' | 'critical',
    message: string
  ): Promise<Alert> {
    const alert: Alert = {
      id: uuidv4(),
      nodeId,
      timestamp: new Date(),
      type,
      severity,
      message,
      acknowledged: false,
    };

    try {
      await query(
        `INSERT INTO alerts (id, node_id, timestamp, type, severity, message, acknowledged)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [alert.id, alert.nodeId, alert.timestamp, alert.type, alert.severity, alert.message, alert.acknowledged]
      );
    } catch (error) {
      logger.error('Error creating alert:', error);
    }

    return alert;
  }

  getMonitoredNodes(): NodeConfig[] {
    return Array.from(this.monitoredNodes.values());
  }

  isMonitoring(nodeId: string): boolean {
    return this.monitoredNodes.has(nodeId);
  }

  async stopAllMonitoring(): Promise<void> {
    const stopPromises = Array.from(this.monitoredNodes.keys()).map(nodeId => this.stopMonitoring(nodeId));
    await Promise.all(stopPromises);
    logger.info('Stopped all monitoring');
  }
}

export default new MonitoringService();

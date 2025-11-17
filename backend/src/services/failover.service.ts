import { v4 as uuidv4 } from 'uuid';
import { FailoverAction, NodeConfig } from '../types';
import logger from '../config/logger';
import polkadotService from './polkadot.service';
import monitoringService from './monitoring.service';
import { query } from '../config/database';

export class FailoverService {
  private failoverInProgress: Map<string, boolean> = new Map();
  private restartAttempts: Map<string, number> = new Map();
  private maxRestartAttempts = parseInt(process.env.MAX_RESTART_ATTEMPTS || '3');

  async handleNodeFailure(nodeId: string, eventId: string): Promise<FailoverAction | null> {
    if (this.failoverInProgress.get(nodeId)) {
      logger.warn(`Failover already in progress for node ${nodeId}`);
      return null;
    }

    this.failoverInProgress.set(nodeId, true);
    const startTime = Date.now();

    try {
      logger.info(`Starting failover process for node ${nodeId}`);

      // Get node configuration
      const nodeResult = await query('SELECT * FROM nodes WHERE id = $1', [nodeId]);
      if (nodeResult.rows.length === 0) {
        throw new Error(`Node ${nodeId} not found in database`);
      }

      const node = this.mapDbNodeToConfig(nodeResult.rows[0]);

      // Determine failover strategy
      const strategy = await this.determineFailoverStrategy(node);

      let action: FailoverAction;

      switch (strategy) {
        case 'restart':
          action = await this.restartNode(nodeId, eventId);
          break;
        case 'switch_standby':
          action = await this.switchToStandby(nodeId, eventId);
          break;
        case 'cross_chain_failover':
          action = await this.performCrossChainFailover(nodeId, eventId);
          break;
        default:
          throw new Error(`Unknown failover strategy: ${strategy}`);
      }

      action.duration = Date.now() - startTime;

      // Save failover action to database
      await this.saveFailoverAction(action);

      // Mark failure event as resolved if failover was successful
      if (action.success) {
        await query('UPDATE failure_events SET resolved = true WHERE id = $1', [eventId]);
        this.restartAttempts.delete(nodeId);
      }

      return action;
    } catch (error) {
      logger.error(`Failover failed for node ${nodeId}:`, error);

      const failedAction: FailoverAction = {
        id: uuidv4(),
        eventId,
        timestamp: new Date(),
        action: 'restart',
        sourceNodeId: nodeId,
        success: false,
        duration: Date.now() - startTime,
        details: `Failover failed: ${error}`,
      };

      await this.saveFailoverAction(failedAction);
      return failedAction;
    } finally {
      this.failoverInProgress.set(nodeId, false);
    }
  }

  private async determineFailoverStrategy(node: NodeConfig): Promise<string> {
    const attempts = this.restartAttempts.get(node.id) || 0;

    if (attempts < this.maxRestartAttempts) {
      return 'restart';
    }

    // Check if standby node is available
    const standbyResult = await query(
      'SELECT * FROM nodes WHERE is_standby = true AND type = $1 AND parachain_id = $2 LIMIT 1',
      [node.type, node.parachainId || null]
    );

    if (standbyResult.rows.length > 0) {
      return 'switch_standby';
    }

    // If no standby, try cross-chain failover for parachains
    if (node.type === 'parachain') {
      return 'cross_chain_failover';
    }

    // Default to restart
    return 'restart';
  }

  private async restartNode(nodeId: string, eventId: string): Promise<FailoverAction> {
    const action: FailoverAction = {
      id: uuidv4(),
      eventId,
      timestamp: new Date(),
      action: 'restart',
      sourceNodeId: nodeId,
      success: false,
      duration: 0,
      details: '',
    };

    try {
      logger.info(`Attempting to restart node ${nodeId}`);

      // Disconnect and reconnect
      await polkadotService.disconnectNode(nodeId);
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

      const nodeResult = await query('SELECT * FROM nodes WHERE id = $1', [nodeId]);
      const node = this.mapDbNodeToConfig(nodeResult.rows[0]);

      await polkadotService.connectToNode(node);

      // Verify connection
      const isConnected = polkadotService.isNodeConnected(nodeId);

      if (isConnected) {
        action.success = true;
        action.details = 'Node successfully restarted';
        logger.info(`Successfully restarted node ${nodeId}`);
        this.restartAttempts.delete(nodeId);
      } else {
        const attempts = (this.restartAttempts.get(nodeId) || 0) + 1;
        this.restartAttempts.set(nodeId, attempts);
        action.details = `Restart failed. Attempt ${attempts}/${this.maxRestartAttempts}`;
        logger.warn(action.details);
      }
    } catch (error) {
      action.details = `Restart failed: ${error}`;
      logger.error(action.details);
    }

    return action;
  }

  private async switchToStandby(nodeId: string, eventId: string): Promise<FailoverAction> {
    const action: FailoverAction = {
      id: uuidv4(),
      eventId,
      timestamp: new Date(),
      action: 'switch_standby',
      sourceNodeId: nodeId,
      success: false,
      duration: 0,
      details: '',
    };

    try {
      logger.info(`Switching to standby node for ${nodeId}`);

      // Get the failed node's configuration
      const nodeResult = await query('SELECT * FROM nodes WHERE id = $1', [nodeId]);
      const failedNode = this.mapDbNodeToConfig(nodeResult.rows[0]);

      // Find suitable standby node
      const standbyResult = await query(
        `SELECT * FROM nodes
         WHERE is_standby = true
         AND type = $1
         AND parachain_id = $2
         AND id != $3
         LIMIT 1`,
        [failedNode.type, failedNode.parachainId || null, nodeId]
      );

      if (standbyResult.rows.length === 0) {
        action.details = 'No standby node available';
        return action;
      }

      const standbyNode = this.mapDbNodeToConfig(standbyResult.rows[0]);
      action.targetNodeId = standbyNode.id;

      // Connect to standby node
      await polkadotService.connectToNode(standbyNode);

      // Start monitoring standby node
      await monitoringService.startMonitoring(standbyNode);

      // Mark standby node as active and failed node as standby
      await query('UPDATE nodes SET is_standby = false WHERE id = $1', [standbyNode.id]);
      await query('UPDATE nodes SET is_standby = true WHERE id = $1', [nodeId]);

      action.success = true;
      action.details = `Successfully switched to standby node ${standbyNode.name}`;
      logger.info(action.details);
    } catch (error) {
      action.details = `Standby switch failed: ${error}`;
      logger.error(action.details);
    }

    return action;
  }

  private async performCrossChainFailover(nodeId: string, eventId: string): Promise<FailoverAction> {
    const action: FailoverAction = {
      id: uuidv4(),
      eventId,
      timestamp: new Date(),
      action: 'cross_chain_failover',
      sourceNodeId: nodeId,
      success: false,
      duration: 0,
      details: '',
    };

    try {
      logger.info(`Performing cross-chain failover for ${nodeId}`);

      // Get the failed parachain node
      const nodeResult = await query('SELECT * FROM nodes WHERE id = $1', [nodeId]);
      const failedNode = this.mapDbNodeToConfig(nodeResult.rows[0]);

      if (failedNode.type !== 'parachain') {
        action.details = 'Cross-chain failover only supported for parachains';
        return action;
      }

      // Find another parachain node
      const alternativeResult = await query(
        `SELECT * FROM nodes
         WHERE type = 'parachain'
         AND id != $1
         AND is_standby = false
         LIMIT 1`,
        [nodeId]
      );

      if (alternativeResult.rows.length === 0) {
        action.details = 'No alternative parachain available for cross-chain failover';
        return action;
      }

      const alternativeNode = this.mapDbNodeToConfig(alternativeResult.rows[0]);
      action.targetNodeId = alternativeNode.id;

      // In a real implementation, this would use XCM to route transactions
      // For now, we'll just verify the alternative node is healthy
      const isHealthy = await polkadotService.getNodeHealth(alternativeNode.id);

      if (!isHealthy) {
        // Try to connect and start monitoring
        await polkadotService.connectToNode(alternativeNode);
        await monitoringService.startMonitoring(alternativeNode);
      }

      action.success = true;
      action.details = `Cross-chain failover to parachain ${alternativeNode.name} initiated`;
      logger.info(action.details);
    } catch (error) {
      action.details = `Cross-chain failover failed: ${error}`;
      logger.error(action.details);
    }

    return action;
  }

  private async saveFailoverAction(action: FailoverAction): Promise<void> {
    try {
      await query(
        `INSERT INTO failover_actions
         (id, event_id, timestamp, action, source_node_id, target_node_id, success, duration, details)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          action.id,
          action.eventId,
          action.timestamp,
          action.action,
          action.sourceNodeId,
          action.targetNodeId || null,
          action.success,
          action.duration,
          action.details,
        ]
      );
    } catch (error) {
      logger.error('Error saving failover action to database:', error);
    }
  }

  private mapDbNodeToConfig(dbNode: any): NodeConfig {
    return {
      id: dbNode.id,
      name: dbNode.name,
      wsEndpoint: dbNode.ws_endpoint,
      type: dbNode.type,
      isStandby: dbNode.is_standby,
      parachainId: dbNode.parachain_id,
    };
  }

  async getFailoverHistory(nodeId?: string, limit: number = 50): Promise<FailoverAction[]> {
    try {
      const queryText = nodeId
        ? 'SELECT * FROM failover_actions WHERE source_node_id = $1 OR target_node_id = $1 ORDER BY timestamp DESC LIMIT $2'
        : 'SELECT * FROM failover_actions ORDER BY timestamp DESC LIMIT $1';

      const params = nodeId ? [nodeId, limit] : [limit];
      const result = await query(queryText, params);

      return result.rows.map((row: any) => ({
        id: row.id,
        eventId: row.event_id,
        timestamp: row.timestamp,
        action: row.action,
        sourceNodeId: row.source_node_id,
        targetNodeId: row.target_node_id,
        success: row.success,
        duration: row.duration,
        details: row.details,
      }));
    } catch (error) {
      logger.error('Error getting failover history:', error);
      return [];
    }
  }
}

export default new FailoverService();

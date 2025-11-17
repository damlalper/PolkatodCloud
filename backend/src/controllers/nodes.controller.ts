import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { NodeConfig } from '../types';
import monitoringService from '../services/monitoring.service';
import polkadotService from '../services/polkadot.service';
import { query } from '../config/database';
import logger from '../config/logger';

export class NodesController {
  async getAllNodes(req: Request, res: Response): Promise<void> {
    try {
      const result = await query('SELECT * FROM nodes ORDER BY created_at DESC');

      const nodes = result.rows.map((row: any) => ({
        id: row.id,
        name: row.name,
        wsEndpoint: row.ws_endpoint,
        type: row.type,
        isStandby: row.is_standby,
        parachainId: row.parachain_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));

      res.json({ success: true, nodes });
    } catch (error) {
      logger.error('Error getting all nodes:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve nodes' });
    }
  }

  async getNodeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await query('SELECT * FROM nodes WHERE id = $1', [id]);

      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Node not found' });
        return;
      }

      const row = result.rows[0];
      const node = {
        id: row.id,
        name: row.name,
        wsEndpoint: row.ws_endpoint,
        type: row.type,
        isStandby: row.is_standby,
        parachainId: row.parachain_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };

      res.json({ success: true, node });
    } catch (error) {
      logger.error('Error getting node by ID:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve node' });
    }
  }

  async createNode(req: Request, res: Response): Promise<void> {
    try {
      const { name, wsEndpoint, type, isStandby, parachainId } = req.body;

      if (!name || !wsEndpoint || !type) {
        res.status(400).json({ success: false, error: 'Missing required fields' });
        return;
      }

      const nodeId = uuidv4();
      const nodeConfig: NodeConfig = {
        id: nodeId,
        name,
        wsEndpoint,
        type,
        isStandby: isStandby || false,
        parachainId,
      };

      // Save to database
      await query(
        `INSERT INTO nodes (id, name, ws_endpoint, type, is_standby, parachain_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [nodeConfig.id, nodeConfig.name, nodeConfig.wsEndpoint, nodeConfig.type, nodeConfig.isStandby, nodeConfig.parachainId]
      );

      // Start monitoring the node
      await monitoringService.startMonitoring(nodeConfig);

      res.status(201).json({ success: true, node: nodeConfig });
    } catch (error) {
      logger.error('Error creating node:', error);
      res.status(500).json({ success: false, error: 'Failed to create node' });
    }
  }

  async updateNode(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, wsEndpoint, isStandby, parachainId } = req.body;

      const result = await query('SELECT * FROM nodes WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Node not found' });
        return;
      }

      await query(
        `UPDATE nodes
         SET name = COALESCE($2, name),
             ws_endpoint = COALESCE($3, ws_endpoint),
             is_standby = COALESCE($4, is_standby),
             parachain_id = COALESCE($5, parachain_id),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [id, name, wsEndpoint, isStandby, parachainId]
      );

      const updatedResult = await query('SELECT * FROM nodes WHERE id = $1', [id]);
      const row = updatedResult.rows[0];

      const updatedNode = {
        id: row.id,
        name: row.name,
        wsEndpoint: row.ws_endpoint,
        type: row.type,
        isStandby: row.is_standby,
        parachainId: row.parachain_id,
      };

      res.json({ success: true, node: updatedNode });
    } catch (error) {
      logger.error('Error updating node:', error);
      res.status(500).json({ success: false, error: 'Failed to update node' });
    }
  }

  async deleteNode(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const result = await query('SELECT * FROM nodes WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Node not found' });
        return;
      }

      // Stop monitoring
      if (monitoringService.isMonitoring(id)) {
        await monitoringService.stopMonitoring(id);
      }

      // Delete from database
      await query('DELETE FROM nodes WHERE id = $1', [id]);

      res.json({ success: true, message: 'Node deleted successfully' });
    } catch (error) {
      logger.error('Error deleting node:', error);
      res.status(500).json({ success: false, error: 'Failed to delete node' });
    }
  }

  async getNodeHealth(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!monitoringService.isMonitoring(id)) {
        res.status(404).json({ success: false, error: 'Node is not being monitored' });
        return;
      }

      const healthResult = await monitoringService.checkNodeHealth(id);
      res.json({ success: true, health: healthResult });
    } catch (error) {
      logger.error('Error getting node health:', error);
      res.status(500).json({ success: false, error: 'Failed to check node health' });
    }
  }

  async getNodeMetrics(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { limit = 100, offset = 0 } = req.query;

      const result = await query(
        `SELECT * FROM node_metrics
         WHERE node_id = $1
         ORDER BY timestamp DESC
         LIMIT $2 OFFSET $3`,
        [id, limit, offset]
      );

      const metrics = result.rows.map((row: any) => ({
        nodeId: row.node_id,
        timestamp: row.timestamp,
        cpuUsage: parseFloat(row.cpu_usage),
        memoryUsage: parseFloat(row.memory_usage),
        diskUsage: parseFloat(row.disk_usage),
        networkLatency: row.network_latency,
        peerCount: row.peer_count,
        blockHeight: row.block_height,
        finalizedBlock: row.finalized_block,
        syncStatus: row.sync_status,
      }));

      res.json({ success: true, metrics });
    } catch (error) {
      logger.error('Error getting node metrics:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve metrics' });
    }
  }

  async startMonitoring(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const result = await query('SELECT * FROM nodes WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Node not found' });
        return;
      }

      if (monitoringService.isMonitoring(id)) {
        res.status(400).json({ success: false, error: 'Node is already being monitored' });
        return;
      }

      const row = result.rows[0];
      const nodeConfig: NodeConfig = {
        id: row.id,
        name: row.name,
        wsEndpoint: row.ws_endpoint,
        type: row.type,
        isStandby: row.is_standby,
        parachainId: row.parachain_id,
      };

      await monitoringService.startMonitoring(nodeConfig);

      res.json({ success: true, message: 'Monitoring started' });
    } catch (error) {
      logger.error('Error starting monitoring:', error);
      res.status(500).json({ success: false, error: 'Failed to start monitoring' });
    }
  }

  async stopMonitoring(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!monitoringService.isMonitoring(id)) {
        res.status(400).json({ success: false, error: 'Node is not being monitored' });
        return;
      }

      await monitoringService.stopMonitoring(id);

      res.json({ success: true, message: 'Monitoring stopped' });
    } catch (error) {
      logger.error('Error stopping monitoring:', error);
      res.status(500).json({ success: false, error: 'Failed to stop monitoring' });
    }
  }
}

export default new NodesController();

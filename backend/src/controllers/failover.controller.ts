import { Request, Response } from 'express';
import failoverService from '../services/failover.service';
import { query } from '../config/database';
import logger from '../config/logger';

export class FailoverController {
  async getFailoverHistory(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId, limit = 50 } = req.query;

      const actions = await failoverService.getFailoverHistory(
        nodeId as string | undefined,
        parseInt(limit as string)
      );

      res.json({ success: true, actions, total: actions.length });
    } catch (error) {
      logger.error('Error getting failover history:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve failover history' });
    }
  }

  async getFailoverStats(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId } = req.query;

      let queryText = `
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN success = true THEN 1 END) as successful,
          COUNT(CASE WHEN success = false THEN 1 END) as failed,
          COUNT(CASE WHEN action = 'restart' THEN 1 END) as restarts,
          COUNT(CASE WHEN action = 'switch_standby' THEN 1 END) as standby_switches,
          COUNT(CASE WHEN action = 'cross_chain_failover' THEN 1 END) as cross_chain,
          AVG(duration) as avg_duration
        FROM failover_actions
      `;

      const params: any[] = [];
      if (nodeId) {
        queryText += ' WHERE source_node_id = $1';
        params.push(nodeId);
      }

      const result = await query(queryText, params);
      const stats = result.rows[0];

      res.json({
        success: true,
        stats: {
          total: parseInt(stats.total),
          successful: parseInt(stats.successful),
          failed: parseInt(stats.failed),
          byAction: {
            restarts: parseInt(stats.restarts),
            standby_switches: parseInt(stats.standby_switches),
            cross_chain: parseInt(stats.cross_chain),
          },
          avgDuration: parseFloat(stats.avg_duration) || 0,
        },
      });
    } catch (error) {
      logger.error('Error getting failover stats:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve failover stats' });
    }
  }

  async triggerManualFailover(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId, eventId } = req.body;

      if (!nodeId || !eventId) {
        res.status(400).json({ success: false, error: 'Node ID and event ID are required' });
        return;
      }

      const action = await failoverService.handleNodeFailure(nodeId, eventId);

      if (!action) {
        res.status(409).json({ success: false, error: 'Failover already in progress for this node' });
        return;
      }

      res.json({ success: true, action });
    } catch (error) {
      logger.error('Error triggering manual failover:', error);
      res.status(500).json({ success: false, error: 'Failed to trigger failover' });
    }
  }

  async getFailureEvents(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId, resolved, limit = 50, offset = 0 } = req.query;

      let queryText = 'SELECT * FROM failure_events WHERE 1=1';
      const params: any[] = [];
      let paramCount = 0;

      if (nodeId) {
        paramCount++;
        queryText += ` AND node_id = $${paramCount}`;
        params.push(nodeId);
      }

      if (resolved !== undefined) {
        paramCount++;
        queryText += ` AND resolved = $${paramCount}`;
        params.push(resolved === 'true');
      }

      queryText += ` ORDER BY timestamp DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
      params.push(limit, offset);

      const result = await query(queryText, params);

      const events = result.rows.map((row: any) => ({
        id: row.id,
        nodeId: row.node_id,
        timestamp: row.timestamp,
        failureType: row.failure_type,
        severity: row.severity,
        details: row.details,
        resolved: row.resolved,
        createdAt: row.created_at,
      }));

      res.json({ success: true, events, total: events.length });
    } catch (error) {
      logger.error('Error getting failure events:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve failure events' });
    }
  }
}

export default new FailoverController();

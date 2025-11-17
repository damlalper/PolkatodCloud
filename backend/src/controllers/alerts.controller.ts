import { Request, Response } from 'express';
import { query } from '../config/database';
import logger from '../config/logger';

export class AlertsController {
  async getAllAlerts(req: Request, res: Response): Promise<void> {
    try {
      const { limit = 50, offset = 0, nodeId, severity, acknowledged } = req.query;

      let queryText = 'SELECT * FROM alerts WHERE 1=1';
      const params: any[] = [];
      let paramCount = 0;

      if (nodeId) {
        paramCount++;
        queryText += ` AND node_id = $${paramCount}`;
        params.push(nodeId);
      }

      if (severity) {
        paramCount++;
        queryText += ` AND severity = $${paramCount}`;
        params.push(severity);
      }

      if (acknowledged !== undefined) {
        paramCount++;
        queryText += ` AND acknowledged = $${paramCount}`;
        params.push(acknowledged === 'true');
      }

      queryText += ` ORDER BY timestamp DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
      params.push(limit, offset);

      const result = await query(queryText, params);

      const alerts = result.rows.map((row: any) => ({
        id: row.id,
        nodeId: row.node_id,
        timestamp: row.timestamp,
        type: row.type,
        severity: row.severity,
        message: row.message,
        acknowledged: row.acknowledged,
        createdAt: row.created_at,
      }));

      res.json({ success: true, alerts, total: alerts.length });
    } catch (error) {
      logger.error('Error getting alerts:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve alerts' });
    }
  }

  async getAlertById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await query('SELECT * FROM alerts WHERE id = $1', [id]);

      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Alert not found' });
        return;
      }

      const row = result.rows[0];
      const alert = {
        id: row.id,
        nodeId: row.node_id,
        timestamp: row.timestamp,
        type: row.type,
        severity: row.severity,
        message: row.message,
        acknowledged: row.acknowledged,
        createdAt: row.created_at,
      };

      res.json({ success: true, alert });
    } catch (error) {
      logger.error('Error getting alert by ID:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve alert' });
    }
  }

  async acknowledgeAlert(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const result = await query('SELECT * FROM alerts WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Alert not found' });
        return;
      }

      await query('UPDATE alerts SET acknowledged = true WHERE id = $1', [id]);

      res.json({ success: true, message: 'Alert acknowledged' });
    } catch (error) {
      logger.error('Error acknowledging alert:', error);
      res.status(500).json({ success: false, error: 'Failed to acknowledge alert' });
    }
  }

  async acknowledgeMultiple(req: Request, res: Response): Promise<void> {
    try {
      const { alertIds } = req.body;

      if (!alertIds || !Array.isArray(alertIds) || alertIds.length === 0) {
        res.status(400).json({ success: false, error: 'Invalid alert IDs' });
        return;
      }

      const placeholders = alertIds.map((_, i) => `$${i + 1}`).join(',');
      await query(`UPDATE alerts SET acknowledged = true WHERE id IN (${placeholders})`, alertIds);

      res.json({ success: true, message: `${alertIds.length} alerts acknowledged` });
    } catch (error) {
      logger.error('Error acknowledging multiple alerts:', error);
      res.status(500).json({ success: false, error: 'Failed to acknowledge alerts' });
    }
  }

  async deleteAlert(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const result = await query('SELECT * FROM alerts WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ success: false, error: 'Alert not found' });
        return;
      }

      await query('DELETE FROM alerts WHERE id = $1', [id]);

      res.json({ success: true, message: 'Alert deleted' });
    } catch (error) {
      logger.error('Error deleting alert:', error);
      res.status(500).json({ success: false, error: 'Failed to delete alert' });
    }
  }

  async getAlertStats(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId } = req.query;

      let queryText = `
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN acknowledged = false THEN 1 END) as unacknowledged,
          COUNT(CASE WHEN severity = 'critical' THEN 1 END) as critical,
          COUNT(CASE WHEN severity = 'high' THEN 1 END) as high,
          COUNT(CASE WHEN severity = 'medium' THEN 1 END) as medium,
          COUNT(CASE WHEN severity = 'low' THEN 1 END) as low
        FROM alerts
      `;

      const params: any[] = [];
      if (nodeId) {
        queryText += ' WHERE node_id = $1';
        params.push(nodeId);
      }

      const result = await query(queryText, params);
      const stats = result.rows[0];

      res.json({
        success: true,
        stats: {
          total: parseInt(stats.total),
          unacknowledged: parseInt(stats.unacknowledged),
          bySeverity: {
            critical: parseInt(stats.critical),
            high: parseInt(stats.high),
            medium: parseInt(stats.medium),
            low: parseInt(stats.low),
          },
        },
      });
    } catch (error) {
      logger.error('Error getting alert stats:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve alert stats' });
    }
  }
}

export default new AlertsController();

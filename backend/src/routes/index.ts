import { Router } from 'express';
import nodesController from '../controllers/nodes.controller';
import alertsController from '../controllers/alerts.controller';
import failoverController from '../controllers/failover.controller';
import predictionController from '../controllers/prediction.controller';
import { authMiddleware, optionalAuth } from '../middleware/auth.middleware';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Nodes routes
router.get('/nodes', optionalAuth, nodesController.getAllNodes.bind(nodesController));
router.get('/nodes/:id', optionalAuth, nodesController.getNodeById.bind(nodesController));
router.post('/nodes', optionalAuth, nodesController.createNode.bind(nodesController));
router.put('/nodes/:id', optionalAuth, nodesController.updateNode.bind(nodesController));
router.delete('/nodes/:id', optionalAuth, nodesController.deleteNode.bind(nodesController));
router.get('/nodes/:id/health', optionalAuth, nodesController.getNodeHealth.bind(nodesController));
router.get('/nodes/:id/metrics', optionalAuth, nodesController.getNodeMetrics.bind(nodesController));
router.post('/nodes/:id/start-monitoring', optionalAuth, nodesController.startMonitoring.bind(nodesController));
router.post('/nodes/:id/stop-monitoring', optionalAuth, nodesController.stopMonitoring.bind(nodesController));

// Alerts routes
router.get('/alerts', optionalAuth, alertsController.getAllAlerts.bind(alertsController));
router.get('/alerts/stats', optionalAuth, alertsController.getAlertStats.bind(alertsController));
router.get('/alerts/:id', optionalAuth, alertsController.getAlertById.bind(alertsController));
router.post('/alerts/:id/acknowledge', optionalAuth, alertsController.acknowledgeAlert.bind(alertsController));
router.post('/alerts/acknowledge-multiple', optionalAuth, alertsController.acknowledgeMultiple.bind(alertsController));
router.delete('/alerts/:id', optionalAuth, alertsController.deleteAlert.bind(alertsController));

// Failover routes
router.get('/failover/history', optionalAuth, failoverController.getFailoverHistory.bind(failoverController));
router.get('/failover/stats', optionalAuth, failoverController.getFailoverStats.bind(failoverController));
router.post('/failover/trigger', optionalAuth, failoverController.triggerManualFailover.bind(failoverController));
router.get('/failover/events', optionalAuth, failoverController.getFailureEvents.bind(failoverController));

// Prediction routes
router.get('/predictions/:nodeId', optionalAuth, predictionController.getPredictions.bind(predictionController));
router.post('/predictions/:nodeId/predict', optionalAuth, predictionController.predictFailure.bind(predictionController));
router.post('/predictions/train', optionalAuth, predictionController.trainModel.bind(predictionController));
router.get('/predictions/stats', optionalAuth, predictionController.getPredictionStats.bind(predictionController));

export default router;

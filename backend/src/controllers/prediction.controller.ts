import { Request, Response } from 'express';
import { PredictionResult } from '../types';
import predictionService from '../services/prediction.service';
import logger from '../config/logger';

export class PredictionController {
  async getPredictions(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId } = req.params;
      const { limit = 50 } = req.query;

      if (!nodeId) {
        res.status(400).json({ success: false, error: 'Node ID is required' });
        return;
      }

      const predictions = await predictionService.getPredictionsHistory(
        nodeId,
        parseInt(limit as string)
      );

      res.json({ success: true, predictions });
    } catch (error) {
      logger.error('Error getting predictions:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve predictions' });
    }
  }

  async predictFailure(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId } = req.params;

      if (!nodeId) {
        res.status(400).json({ success: false, error: 'Node ID is required' });
        return;
      }

      const prediction = await predictionService.predictFailure(nodeId);

      if (!prediction) {
        res.status(404).json({ success: false, error: 'Could not generate prediction - insufficient data' });
        return;
      }

      res.json({ success: true, prediction });
    } catch (error) {
      logger.error('Error generating prediction:', error);
      res.status(500).json({ success: false, error: 'Failed to generate prediction' });
    }
  }

  async trainModel(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId, failureType } = req.body;

      if (!nodeId || !failureType) {
        res.status(400).json({ success: false, error: 'Node ID and failure type are required' });
        return;
      }

      // Start training asynchronously
      predictionService.trainModel(nodeId, failureType)
        .then(() => {
          logger.info(`Model training completed for ${failureType} on node ${nodeId}`);
        })
        .catch((error) => {
          logger.error(`Model training failed for ${failureType} on node ${nodeId}:`, error);
        });

      res.json({
        success: true,
        message: `Training started for ${failureType} on node ${nodeId}. This may take several minutes.`
      });
    } catch (error) {
      logger.error('Error starting model training:', error);
      res.status(500).json({ success: false, error: 'Failed to start model training' });
    }
  }

  async getPredictionStats(req: Request, res: Response): Promise<void> {
    try {
      const { nodeId } = req.query;

      // This would calculate statistics about prediction accuracy
      // For now, return basic structure
      const stats = {
        totalPredictions: 0,
        accuratePredictions: 0,
        falsePositives: 0,
        falseNegatives: 0,
        accuracy: 0,
        recentPredictions: [],
      };

      res.json({ success: true, stats });
    } catch (error) {
      logger.error('Error getting prediction stats:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve prediction stats' });
    }
  }
}

export default new PredictionController();

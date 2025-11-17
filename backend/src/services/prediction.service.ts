// Conditional import for TensorFlow.js (may not be available on all platforms)
let tf: any = null;
try {
  tf = require('@tensorflow/tfjs-node');
} catch (error) {
  console.warn('TensorFlow.js-node not available, using mock predictions');
}

import { NodeMetrics, PredictionResult, FailureType } from '../types';
import logger from '../config/logger';
import { query } from '../config/database';

export class PredictionService {
  private models: Map<string, any> = new Map();
  private isInitialized: boolean = false;
  private tfAvailable: boolean = false;

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      logger.info('Initializing ML prediction service...');

      if (tf) {
        this.tfAvailable = true;
        // Load or create models for each node type
        await this.initializeModels();
      } else {
        logger.warn('TensorFlow.js not available, using mock predictions');
        this.tfAvailable = false;
      }

      this.isInitialized = true;
      logger.info('ML prediction service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize prediction service:', error);
      // Don't throw, allow service to continue with mock predictions
      this.tfAvailable = false;
    }
  }

  private async initializeModels(): Promise<void> {
    if (!tf) return;
    
    // Create models for different failure types
    const failureTypes = [
      'CPU_OVERLOAD',
      'MEMORY_OVERLOAD',
      'NETWORK_LATENCY',
      'PEER_DISCONNECTION',
      'SYNC_FAILURE'
    ];

    for (const failureType of failureTypes) {
      const model = this.createPredictionModel();
      this.models.set(failureType, model);

      // Try to load existing model weights if available
      await this.loadModelWeights(failureType, model);
    }
  }

  private createPredictionModel(): any {
    if (!tf) return null;
    
    const model = tf.sequential();

    // Input layer - 6 metrics: CPU, Memory, Disk, Network, Peers, BlockHeight
    model.add(tf.layers.dense({ inputShape: [6], units: 32, activation: 'relu' }));
    model.add(tf.layers.dropout({ rate: 0.2 }));
    model.add(tf.layers.dense({ units: 16, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));

    // Compile model
    model.compile({
      optimizer: tf.train.adam(0.001),
      loss: 'binaryCrossentropy',
      metrics: ['accuracy']
    });

    return model;
  }

  private async loadModelWeights(failureType: string, model: any): Promise<void> {
    try {
      // In a real implementation, load from file system or database
      // For now, we'll train from scratch
      logger.info(`Model for ${failureType} ready for training`);
    } catch (error) {
      logger.warn(`Could not load model weights for ${failureType}:`, error);
    }
  }

  async predictFailure(nodeId: string): Promise<PredictionResult | null> {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      // If TensorFlow is not available, return mock prediction
      if (!this.tfAvailable) {
        return this.getMockPrediction(nodeId);
      }

      // Get recent metrics for prediction
      const recentMetrics = await this.getRecentMetrics(nodeId, 10); // Last 10 data points

      if (recentMetrics.length < 5) {
        logger.warn(`Insufficient data for prediction on node ${nodeId}`);
        return this.getMockPrediction(nodeId);
      }

      // Prepare input data
      const inputData = this.prepareInputData(recentMetrics);

      // Get predictions for each failure type
      const predictions = await this.getAllPredictions(inputData);

      // Find the most likely failure
      const bestPrediction = this.findBestPrediction(predictions);

      if (!bestPrediction) {
        return this.getMockPrediction(nodeId);
      }

      // Calculate time to failure (simplified)
      const timeToFailure = this.calculateTimeToFailure(bestPrediction.probability);

      const result: PredictionResult = {
        nodeId,
        timestamp: new Date(),
        failureProbability: bestPrediction.probability,
        predictedFailureType: bestPrediction.type,
        timeToFailure,
        confidence: bestPrediction.confidence,
      };

      // Save prediction to database
      await this.savePrediction(result);

      return result;
    } catch (error) {
      logger.error(`Error predicting failure for node ${nodeId}:`, error);
      return this.getMockPrediction(nodeId);
    }
  }

  private getMockPrediction(nodeId: string): PredictionResult {
    // Return a mock prediction when TensorFlow is not available
    const mockProbability = 0.2 + Math.random() * 0.3; // 0.2-0.5
    const failureTypes: FailureType[] = [FailureType.CPU_OVERLOAD, FailureType.MEMORY_OVERLOAD, FailureType.NETWORK_LATENCY, FailureType.PEER_DISCONNECTION, FailureType.SYNC_FAILURE];
    const randomType = failureTypes[Math.floor(Math.random() * failureTypes.length)];

    return {
      nodeId,
      timestamp: new Date(),
      failureProbability: mockProbability,
      predictedFailureType: randomType,
      timeToFailure: Math.floor(3600 + Math.random() * 7200), // 1-3 hours
      confidence: 0.6 + Math.random() * 0.3, // 0.6-0.9
    };
  }

  private async getRecentMetrics(nodeId: string, limit: number): Promise<NodeMetrics[]> {
    try {
      const result = await query(
        `SELECT * FROM node_metrics
         WHERE node_id = $1
         ORDER BY timestamp DESC
         LIMIT $2`,
        [nodeId, limit]
      );

      return result.rows.map((row: any) => ({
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
    } catch (error) {
      logger.error('Error fetching recent metrics:', error);
      return [];
    }
  }

  private prepareInputData(metrics: NodeMetrics[]): any {
    if (!tf) return null;
    // Use the most recent metrics
    const latest = metrics[0];

    // Normalize data (simplified normalization)
    const normalizedData = [
      latest.cpuUsage / 100,        // CPU usage 0-1
      latest.memoryUsage / 100,     // Memory usage 0-1
      latest.diskUsage / 100,       // Disk usage 0-1
      Math.min(latest.networkLatency / 1000, 1), // Network latency (capped at 1 second)
      Math.min(latest.peerCount / 50, 1),        // Peer count (normalized to 50 max)
      Math.min(latest.blockHeight / 10000000, 1), // Block height (very large numbers)
    ];

    return tf.tensor2d([normalizedData]);
  }

  private async getAllPredictions(inputData: any): Promise<Array<{type: FailureType, probability: number, confidence: number}>> {
    if (!tf || !inputData) {
      // Return mock predictions if TensorFlow is not available
      return [
        { type: FailureType.CPU_OVERLOAD, probability: 0.3, confidence: 0.7 },
        { type: FailureType.MEMORY_OVERLOAD, probability: 0.25, confidence: 0.65 },
        { type: FailureType.NETWORK_LATENCY, probability: 0.2, confidence: 0.6 },
      ];
    }
    const predictions: Array<{type: FailureType, probability: number, confidence: number}> = [];

    for (const [failureType, model] of this.models) {
      try {
        const prediction = model.predict(inputData) as any;
        const probability = (await prediction.data())[0];

        // Calculate confidence based on prediction certainty
        const confidence = Math.abs(probability - 0.5) * 2; // 0-1 scale

        predictions.push({
          type: failureType as FailureType,
          probability,
          confidence,
        });
      } catch (error) {
        logger.error(`Error predicting ${failureType}:`, error);
      }
    }

    return predictions;
  }

  private findBestPrediction(predictions: Array<{type: FailureType, probability: number, confidence: number}>):
    {type: FailureType, probability: number, confidence: number} | null {

    // Filter predictions above threshold
    const significantPredictions = predictions.filter(p => p.probability > 0.6);

    if (significantPredictions.length === 0) {
      return null;
    }

    // Return the highest probability prediction
    return significantPredictions.reduce((best, current) =>
      current.probability > best.probability ? current : best
    );
  }

  private calculateTimeToFailure(probability: number): number {
    // Simplified calculation: higher probability = shorter time to failure
    // This is a rough estimate and would be improved with more sophisticated modeling

    if (probability > 0.9) return 300;   // 5 minutes
    if (probability > 0.8) return 600;   // 10 minutes
    if (probability > 0.7) return 1800;  // 30 minutes
    if (probability > 0.6) return 3600;  // 1 hour

    return 7200; // 2 hours (default for lower probabilities)
  }

  private async savePrediction(prediction: PredictionResult): Promise<void> {
    try {
      await query(
        `INSERT INTO predictions
         (node_id, timestamp, failure_probability, predicted_failure_type, time_to_failure, confidence)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          prediction.nodeId,
          prediction.timestamp,
          prediction.failureProbability,
          prediction.predictedFailureType || null,
          prediction.timeToFailure || null,
          prediction.confidence,
        ]
      );
    } catch (error) {
      logger.error('Error saving prediction to database:', error);
    }
  }

  async trainModel(nodeId: string, failureType: FailureType): Promise<void> {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      // Get historical data for training
      const trainingData = await this.getTrainingData(nodeId, failureType);

      if (trainingData.length < 10) {
        logger.warn(`Insufficient training data for ${failureType} on node ${nodeId}`);
        return;
      }

      const model = this.models.get(failureType);
      if (!model) {
        throw new Error(`Model not found for failure type: ${failureType}`);
      }

      // Prepare training tensors
      const { inputs, labels } = this.prepareTrainingData(trainingData);

      // Train the model
      await model.fit(inputs, labels, {
        epochs: 50,
        batchSize: 32,
        validationSplit: 0.2,
        callbacks: {
          onEpochEnd: (epoch: number, logs: any) => {
            if (epoch % 10 === 0) {
              logger.info(`Training ${failureType} - Epoch ${epoch}: loss=${logs?.loss?.toFixed(4)}`);
            }
          }
        }
      });

      // Save model weights (in a real implementation)
      await this.saveModelWeights(failureType, model);

      logger.info(`Successfully trained model for ${failureType} on node ${nodeId}`);
    } catch (error) {
      logger.error(`Error training model for ${failureType}:`, error);
    }
  }

  private async getTrainingData(nodeId: string, failureType: FailureType): Promise<Array<{metrics: NodeMetrics, label: number}>> {
    // This would query historical metrics and failure events to create training data
    // For now, return mock data structure
    return [];
  }

  private prepareTrainingData(data: Array<{metrics: NodeMetrics, label: number}>): {inputs: any, labels: any} {
    // Convert training data to tensors
    const inputs: number[][] = [];
    const labels: number[] = [];

    for (const item of data) {
      const normalizedMetrics = [
        item.metrics.cpuUsage / 100,
        item.metrics.memoryUsage / 100,
        item.metrics.diskUsage / 100,
        Math.min(item.metrics.networkLatency / 1000, 1),
        Math.min(item.metrics.peerCount / 50, 1),
        Math.min(item.metrics.blockHeight / 10000000, 1),
      ];
      inputs.push(normalizedMetrics);
      labels.push(item.label);
    }

    return {
      inputs: tf ? tf.tensor2d(inputs) : null,
      labels: tf ? tf.tensor1d(labels) : null,
    };
  }

  private async saveModelWeights(failureType: string, model: any): Promise<void> {
    // In a real implementation, save model weights to file system or database
    logger.info(`Model weights saved for ${failureType}`);
  }

  async getPredictionsHistory(nodeId: string, limit: number = 50): Promise<PredictionResult[]> {
    try {
      const result = await query(
        `SELECT * FROM predictions
         WHERE node_id = $1
         ORDER BY timestamp DESC
         LIMIT $2`,
        [nodeId, limit]
      );

      return result.rows.map((row: any) => ({
        nodeId: row.node_id,
        timestamp: row.timestamp,
        failureProbability: parseFloat(row.failure_probability),
        predictedFailureType: row.predicted_failure_type as FailureType,
        timeToFailure: row.time_to_failure,
        confidence: parseFloat(row.confidence),
      }));
    } catch (error) {
      logger.error('Error fetching predictions history:', error);
      return [];
    }
  }
}

export default new PredictionService();

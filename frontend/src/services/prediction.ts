import { PredictionResult } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export class PredictionService {
  async getPredictions(nodeId: string, limit: number = 50): Promise<PredictionResult[]> {
    try {
      const response = await fetch(`${API_BASE}/predictions/${nodeId}?limit=${limit}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      return data.success ? data.predictions : [];
    } catch (error) {
      console.error('Error fetching predictions:', error);
      return [];
    }
  }

  async predictFailure(nodeId: string): Promise<PredictionResult | null> {
    try {
      const response = await fetch(`${API_BASE}/predictions/${nodeId}/predict`, {
        method: 'POST',
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      return data.success ? data.prediction : null;
    } catch (error) {
      console.error('Error predicting failure:', error);
      return null;
    }
  }

  async trainModel(nodeId: string, failureType: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${API_BASE}/predictions/train`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ nodeId, failureType }),
      });
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error training model:', error);
      return { success: false, message: 'Failed to start training' };
    }
  }

  async getPredictionStats(): Promise<any> {
    try {
      const response = await fetch(`${API_BASE}/predictions/stats`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      return data.success ? data.stats : null;
    } catch (error) {
      console.error('Error fetching prediction stats:', error);
      return null;
    }
  }
}

export default new PredictionService();

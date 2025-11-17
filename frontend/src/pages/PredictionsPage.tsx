import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import predictionService from '../services/prediction';
import { PredictionResult } from '../types';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
} from 'recharts';
import { format } from 'date-fns';

const PredictionsPage: React.FC = () => {
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [currentPrediction, setCurrentPrediction] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [training, setTraining] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [selectedFailureType, setSelectedFailureType] = useState('cpu');

  useEffect(() => {
    if (selectedNodeId) {
      loadPredictions(selectedNodeId);
    }
  }, [selectedNodeId]);

  const loadPredictions = async (nodeId: string) => {
    setLoading(true);
    try {
      const data = await predictionService.getPredictions(nodeId);
      setPredictions(data);
      // If we have a current prediction, add it to the list if not already there
      if (currentPrediction && !data.find(p => p.timestamp === currentPrediction.timestamp)) {
        setPredictions([currentPrediction, ...data]);
      }
    } catch (error) {
      console.error('Error loading predictions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePredictFailure = async () => {
    if (!selectedNodeId) return;

    setLoading(true);
    try {
      const prediction = await predictionService.predictFailure(selectedNodeId);
      setCurrentPrediction(prediction);
      // Add to predictions list for chart
      if (prediction) {
        setPredictions([prediction, ...predictions]);
      }
    } catch (error) {
      console.error('Error predicting failure:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTrainModel = async () => {
    if (!selectedNodeId || !selectedFailureType) return;

    setTraining(true);
    try {
      const result = await predictionService.trainModel(selectedNodeId, selectedFailureType);
      alert(result.message);
    } catch (error) {
      console.error('Error training model:', error);
    } finally {
      setTraining(false);
    }
  };

  const getRiskColor = (probability: number) => {
    if (probability > 0.7) return 'text-red-600';
    if (probability > 0.4) return 'text-yellow-600';
    return 'text-green-600';
  };

  const getRiskLevel = (probability: number) => {
    if (probability > 0.7) return 'High Risk';
    if (probability > 0.4) return 'Medium Risk';
    return 'Low Risk';
  };

  // Prepare chart data
  const chartData = predictions
    .slice()
    .reverse()
    .map((pred) => ({
      time: format(new Date(pred.timestamp), 'MM/dd HH:mm'),
      probability: (pred.failureProbability * 100).toFixed(1),
      confidence: (pred.confidence * 100).toFixed(1),
      timestamp: pred.timestamp,
    }));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">ML Predictions</h1>
      </div>

      {/* Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Prediction Controls</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Node ID</label>
              <input
                type="text"
                value={selectedNodeId}
                onChange={(e) => setSelectedNodeId(e.target.value)}
                placeholder="Enter node ID"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Failure Type</label>
              <select
                value={selectedFailureType}
                onChange={(e) => setSelectedFailureType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="cpu">CPU Failure</option>
                <option value="memory">Memory Failure</option>
                <option value="network">Network Failure</option>
                <option value="disk">Disk Failure</option>
              </select>
            </div>
            <div className="flex items-end space-x-2">
              <Button
                onClick={handlePredictFailure}
                disabled={!selectedNodeId || loading}
                className="flex-1"
              >
                {loading ? 'Predicting...' : 'Predict Failure'}
              </Button>
              <Button
                onClick={handleTrainModel}
                disabled={!selectedNodeId || training}
                variant="outline"
                className="flex-1"
              >
                {training ? 'Training...' : 'Train Model'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ML Prediction Charts */}
      {chartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Probability Trends Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Failure Probability Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorProbability" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="time" stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
                  <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#F3F4F6' }}
                    formatter={(value: any) => `${value}%`}
                  />
                  <Area
                    type="monotone"
                    dataKey="probability"
                    stroke="#EF4444"
                    fillOpacity={1}
                    fill="url(#colorProbability)"
                    name="Probability (%)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Confidence Levels Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Confidence Levels</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="time" stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
                  <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#F3F4F6' }}
                    formatter={(value: any) => `${value}%`}
                  />
                  <Legend wrapperStyle={{ color: '#F3F4F6' }} />
                  <Bar dataKey="confidence" fill="#3B82F6" name="Confidence (%)" />
                  <Line
                    type="monotone"
                    dataKey="probability"
                    stroke="#EF4444"
                    strokeWidth={2}
                    name="Probability (%)"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Current Prediction */}
      {currentPrediction && (
        <Card>
          <CardHeader>
            <CardTitle>Current Prediction</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <div className="text-sm text-gray-600">Failure Probability</div>
                <div className={`text-2xl font-bold ${getRiskColor(currentPrediction.failureProbability)}`}>
                  {(currentPrediction.failureProbability * 100).toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Risk Level</div>
                <div className={`text-lg font-semibold ${getRiskColor(currentPrediction.failureProbability)}`}>
                  {getRiskLevel(currentPrediction.failureProbability)}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Predicted Type</div>
                <div className="text-lg font-semibold">
                  {currentPrediction.predictedFailureType || 'Unknown'}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Time to Failure</div>
                <div className="text-lg font-semibold">
                  {currentPrediction.timeToFailure
                    ? `${Math.round(currentPrediction.timeToFailure / 3600)}h`
                    : 'N/A'
                  }
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Prediction History */}
      <Card>
        <CardHeader>
          <CardTitle>Prediction History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-4">Loading predictions...</div>
          ) : predictions.length === 0 ? (
            <div className="text-center py-4 text-gray-500">
              No predictions available. Select a node and generate predictions.
            </div>
          ) : (
            <div className="space-y-4">
              {predictions.map((prediction, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex justify-between items-start">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-1">
                      <div>
                        <div className="text-sm text-gray-600">Probability</div>
                        <div className={`font-semibold ${getRiskColor(prediction.failureProbability)}`}>
                          {(prediction.failureProbability * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Type</div>
                        <div className="font-semibold">
                          {prediction.predictedFailureType || 'Unknown'}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Confidence</div>
                        <div className="font-semibold">
                          {(prediction.confidence * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Time</div>
                        <div className="font-semibold">
                          {new Date(prediction.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded text-sm ${getRiskColor(prediction.failureProbability)} bg-opacity-10`}>
                      {getRiskLevel(prediction.failureProbability)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PredictionsPage;

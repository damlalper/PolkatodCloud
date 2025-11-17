import { useEffect, useState, useRef } from 'react';
import { nodesApi, alertsApi, failoverApi } from '../services/api';
import { Node, AlertStats, FailoverStats, NodeMetrics, FailoverAction } from '../types';
import { websocketService } from '../services/websocket';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { format } from 'date-fns';

interface ChartDataPoint {
  time: string;
  cpu: number;
  memory: number;
  networkLatency: number;
}

export default function Dashboard() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [alertStats, setAlertStats] = useState<AlertStats | null>(null);
  const [failoverStats, setFailoverStats] = useState<FailoverStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [metricsData, setMetricsData] = useState<ChartDataPoint[]>([]);
  const [failoverHistory, setFailoverHistory] = useState<FailoverAction[]>([]);
  const metricsDataRef = useRef<ChartDataPoint[]>([]);
  const maxDataPoints = 50;

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Subscribe to WebSocket metrics updates
    const unsubscribe = websocketService.on('metrics', (message) => {
      const metrics = message.data as NodeMetrics;
      addMetricsData(metrics);
    });

    // Subscribe to failover updates
    const unsubscribeFailover = websocketService.on('failover', () => {
      loadFailoverHistory();
    });

    return () => {
      unsubscribe();
      unsubscribeFailover();
    };
  }, []);

  useEffect(() => {
    loadFailoverHistory();
  }, []);

  const addMetricsData = (metrics: NodeMetrics) => {
    const newPoint: ChartDataPoint = {
      time: format(new Date(metrics.timestamp), 'HH:mm:ss'),
      cpu: metrics.cpuUsage,
      memory: metrics.memoryUsage,
      networkLatency: metrics.networkLatency,
    };

    metricsDataRef.current = [...metricsDataRef.current, newPoint].slice(-maxDataPoints);
    setMetricsData([...metricsDataRef.current]);
  };

  const loadData = async () => {
    try {
      const [nodesRes, alertsRes, failoverRes] = await Promise.all([
        nodesApi.getAll(),
        alertsApi.getStats(),
        failoverApi.getStats(),
      ]);

      if (nodesRes.data.success) {
        setNodes(nodesRes.data.nodes);
        // Load metrics for the first node if available
        if (nodesRes.data.nodes.length > 0 && metricsData.length === 0) {
          loadNodeMetrics(nodesRes.data.nodes[0].id);
        }
      }
      if (alertsRes.data.success) setAlertStats(alertsRes.data.stats);
      if (failoverRes.data.success) setFailoverStats(failoverRes.data.stats);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadNodeMetrics = async (nodeId: string) => {
    try {
      const res = await nodesApi.getMetrics(nodeId, maxDataPoints);
      if (res.data.success && res.data.metrics.length > 0) {
        const chartData = res.data.metrics.map((m: NodeMetrics) => ({
          time: format(new Date(m.timestamp), 'HH:mm:ss'),
          cpu: m.cpuUsage,
          memory: m.memoryUsage,
          networkLatency: m.networkLatency,
        }));
        metricsDataRef.current = chartData;
        setMetricsData(chartData);
      }
    } catch (error) {
      console.error('Error loading node metrics:', error);
    }
  };

  const loadFailoverHistory = async () => {
    try {
      const res = await failoverApi.getHistory({ limit: 20 });
      if (res.data.success) {
        setFailoverHistory(res.data.actions);
      }
    } catch (error) {
      console.error('Error loading failover history:', error);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  // Prepare failover timeline data
  const failoverTimeline = failoverHistory.map((action) => ({
    timestamp: format(new Date(action.timestamp), 'MM/dd HH:mm'),
    action: action.action.replace('_', ' '),
    success: action.success ? 1 : 0,
    duration: action.duration,
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-2">Total Nodes</h3>
          <p className="text-4xl font-bold text-polkadot-pink">{nodes.length}</p>
        </div>

        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-2">Active Alerts</h3>
          <p className="text-4xl font-bold text-yellow-500">
            {alertStats?.unacknowledged || 0}
          </p>
        </div>

        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-2">Failover Success Rate</h3>
          <p className="text-4xl font-bold text-green-500">
            {failoverStats
              ? `${Math.round((failoverStats.successful / failoverStats.total) * 100)}%`
              : 'N/A'}
          </p>
        </div>
      </div>

      {/* Real-time Metrics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CPU Usage Chart */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">CPU Usage (%)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={metricsData}>
              <defs>
                <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E6007A" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#E6007A" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
              <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} domain={[0, 100]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Area
                type="monotone"
                dataKey="cpu"
                stroke="#E6007A"
                fillOpacity={1}
                fill="url(#colorCpu)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Memory Usage Chart */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">Memory Usage (%)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={metricsData}>
              <defs>
                <linearGradient id="colorMemory" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
              <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} domain={[0, 100]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Area
                type="monotone"
                dataKey="memory"
                stroke="#3B82F6"
                fillOpacity={1}
                fill="url(#colorMemory)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Network Latency Chart */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">Network Latency (ms)</h2>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={metricsData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="time" stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
            <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
              labelStyle={{ color: '#F3F4F6' }}
            />
            <Legend wrapperStyle={{ color: '#F3F4F6' }} />
            <Line
              type="monotone"
              dataKey="networkLatency"
              stroke="#10B981"
              strokeWidth={2}
              dot={{ fill: '#10B981', r: 3 }}
              name="Latency (ms)"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Failover Timeline Visualization */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">Failover Timeline</h2>
        {failoverTimeline.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={failoverTimeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="timestamp" stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
              <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF' }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                labelStyle={{ color: '#F3F4F6' }}
                formatter={(value: any, name: string) => {
                  if (name === 'success') {
                    return value === 1 ? 'Success' : 'Failed';
                  }
                  if (name === 'duration') {
                    return `${value}ms`;
                  }
                  return value;
                }}
              />
              <Legend wrapperStyle={{ color: '#F3F4F6' }} />
              <Bar dataKey="success" fill="#10B981" name="Success" />
              <Bar dataKey="duration" fill="#E6007A" name="Duration (ms)" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center py-8 text-gray-400">No failover actions recorded</div>
        )}
      </div>

      {/* Nodes Overview Table */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">Nodes Overview</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2">Name</th>
                <th className="text-left py-2">Type</th>
                <th className="text-left py-2">Endpoint</th>
                <th className="text-left py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {nodes.map((node) => (
                <tr key={node.id} className="border-b border-gray-700">
                  <td className="py-3">{node.name}</td>
                  <td className="py-3 capitalize">{node.type}</td>
                  <td className="py-3 text-sm text-gray-400">{node.wsEndpoint}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded text-xs ${node.isStandby ? 'bg-yellow-900 text-yellow-300' : 'bg-green-900 text-green-300'}`}>
                      {node.isStandby ? 'Standby' : 'Active'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

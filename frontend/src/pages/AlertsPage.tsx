import { useEffect, useState } from 'react';
import { alertsApi } from '../services/api';
import { Alert } from '../types';
import { CheckCircle, Trash2 } from 'lucide-react';

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unacknowledged'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');

  useEffect(() => {
    loadAlerts();
    const interval = setInterval(loadAlerts, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadAlerts = async () => {
    try {
      const res = await alertsApi.getAll({
        acknowledged: filter === 'unacknowledged' ? false : undefined,
        limit: 100,
      });
      if (res.data.success) {
        let filtered = res.data.alerts;
        if (severityFilter !== 'all') {
          filtered = filtered.filter(a => a.severity === severityFilter);
        }
        setAlerts(filtered);
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading alerts:', error);
      setLoading(false);
    }
  };

  const handleAcknowledge = async (id: string) => {
    try {
      await alertsApi.acknowledge(id);
      await loadAlerts();
    } catch (error) {
      console.error('Error acknowledging alert:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await alertsApi.delete(id);
      setAlerts(alerts.filter(a => a.id !== id));
    } catch (error) {
      console.error('Error deleting alert:', error);
    }
  };

  const handleAcknowledgeMultiple = async () => {
    const unacknowledged = alerts.filter(a => !a.acknowledged).map(a => a.id);
    if (unacknowledged.length === 0) return;
    try {
      await alertsApi.acknowledgeMultiple(unacknowledged);
      await loadAlerts();
    } catch (error) {
      console.error('Error acknowledging alerts:', error);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-900 text-red-300';
      case 'high':
        return 'bg-orange-900 text-orange-300';
      case 'medium':
        return 'bg-yellow-900 text-yellow-300';
      case 'low':
        return 'bg-blue-900 text-blue-300';
      default:
        return 'bg-gray-700 text-gray-300';
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  const unacknowledgedCount = alerts.filter(a => !a.acknowledged).length;

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Alerts</h1>
        {unacknowledgedCount > 0 && (
          <button
            onClick={handleAcknowledgeMultiple}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
          >
            Acknowledge All ({unacknowledgedCount})
          </button>
        )}
      </div>

      <div className="bg-gray-800 rounded-lg p-6 mb-8">
        <div className="flex gap-4 mb-6">
          <div>
            <label htmlFor="filter-select" className="text-sm text-gray-400 block">Filter</label>
            <select
              id="filter-select"
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="mt-1 bg-gray-700 rounded px-4 py-2 text-white"
            >
              <option value="all">All Alerts</option>
              <option value="unacknowledged">Unacknowledged</option>
            </select>
          </div>
          <div>
            <label htmlFor="severity-select" className="text-sm text-gray-400 block">Severity</label>
            <select
              id="severity-select"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as any)}
              className="mt-1 bg-gray-700 rounded px-4 py-2 text-white"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {alerts.length === 0 ? (
          <p className="text-gray-400 text-center py-8">No alerts</p>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-lg p-4 ${alert.acknowledged ? 'bg-gray-700' : 'bg-gray-750 border-l-4 border-polkadot-pink'}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${getSeverityColor(alert.severity)}`}>
                        {alert.severity.toUpperCase()}
                      </span>
                      <span className="text-sm text-gray-400">{alert.type}</span>
                      <span className="text-xs text-gray-500">
                        {new Date(alert.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-white">{alert.message}</p>
                    <p className="text-xs text-gray-500 mt-2">Node: {alert.nodeId}</p>
                  </div>
                  <div className="flex gap-2">
                    {!alert.acknowledged && (
                      <button
                        onClick={() => handleAcknowledge(alert.id)}
                        className="text-green-400 hover:text-green-300 p-2"
                        title="Acknowledge"
                      >
                        <CheckCircle size={20} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(alert.id)}
                      className="text-red-400 hover:text-red-300 p-2"
                      title="Delete"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
                {alert.acknowledged && (
                  <p className="text-xs text-gray-500 mt-2">✓ Acknowledged</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

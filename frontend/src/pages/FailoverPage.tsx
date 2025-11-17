import { useEffect, useState } from 'react';
import { failoverApi } from '../services/api';
import { FailoverAction, FailureEvent } from '../types';
import { CheckCircle, AlertCircle, Clock } from 'lucide-react';

export default function FailoverPage() {
  const [failoverActions, setFailoverActions] = useState<FailoverAction[]>([]);
  const [failureEvents, setFailureEvents] = useState<FailureEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'history' | 'events'>('history');

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [actionsRes, eventsRes] = await Promise.all([
        failoverApi.getHistory({ limit: 50 }),
        failoverApi.getEvents({ limit: 50 }),
      ]);

      if (actionsRes.data.success) {
        setFailoverActions(actionsRes.data.actions);
      }
      if (eventsRes.data.success) {
        setFailureEvents(eventsRes.data.events);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading failover data:', error);
      setLoading(false);
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'restart':
        return 'bg-blue-900 text-blue-300';
      case 'switch_standby':
        return 'bg-purple-900 text-purple-300';
      case 'cross_chain_failover':
        return 'bg-pink-900 text-pink-300';
      default:
        return 'bg-gray-700 text-gray-300';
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

  const successCount = failoverActions.filter(a => a.success).length;
  const failureCount = failoverActions.filter(a => !a.success).length;
  const successRate = failoverActions.length > 0
    ? Math.round((successCount / failoverActions.length) * 100)
    : 0;

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">Failover Management</h1>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-gray-800 rounded-lg p-6">
          <p className="text-gray-400 text-sm">Total Failovers</p>
          <p className="text-3xl font-bold">{failoverActions.length}</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-6">
          <p className="text-gray-400 text-sm">Successful</p>
          <p className="text-3xl font-bold text-green-400">{successCount}</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-6">
          <p className="text-gray-400 text-sm">Failed</p>
          <p className="text-3xl font-bold text-red-400">{failureCount}</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-6">
          <p className="text-gray-400 text-sm">Success Rate</p>
          <p className="text-3xl font-bold text-blue-400">{successRate}%</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-700">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-3 font-semibold border-b-2 transition ${
              activeTab === 'history'
                ? 'border-polkadot-pink text-white'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Failover History
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-4 py-3 font-semibold border-b-2 transition ${
              activeTab === 'events'
                ? 'border-polkadot-pink text-white'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Failure Events
          </button>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'history' && (
        <div className="bg-gray-800 rounded-lg p-6">
          {failoverActions.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No failover actions</p>
          ) : (
            <div className="space-y-4">
              {failoverActions.map((action) => (
                <div
                  key={action.id}
                  className={`rounded-lg p-4 border-l-4 ${
                    action.success
                      ? 'bg-green-900 bg-opacity-20 border-green-500'
                      : 'bg-red-900 bg-opacity-20 border-red-500'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        {action.success ? (
                          <CheckCircle className="text-green-400" size={20} />
                        ) : (
                          <AlertCircle className="text-red-400" size={20} />
                        )}
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${getActionColor(action.action)}`}>
                          {action.action.replaceAll('_', ' ').toUpperCase()}
                        </span>
                        <span className="text-sm text-gray-400">
                          {new Date(action.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-400">Source Node</p>
                          <p className="font-semibold">{action.sourceNodeId}</p>
                        </div>
                        {action.targetNodeId && (
                          <div>
                            <p className="text-gray-400">Target Node</p>
                            <p className="font-semibold">{action.targetNodeId}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-gray-400">Duration</p>
                          <div className="flex items-center gap-1">
                            <Clock size={14} />
                            <span>{action.duration}ms</span>
                          </div>
                        </div>
                        <div>
                          <p className="text-gray-400">Status</p>
                          <p className={`font-semibold ${action.success ? 'text-green-400' : 'text-red-400'}`}>
                            {action.success ? 'Success' : 'Failed'}
                          </p>
                        </div>
                      </div>
                      {action.details && (
                        <p className="text-xs text-gray-400 mt-2">{action.details}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'events' && (
        <div className="bg-gray-800 rounded-lg p-6">
          {failureEvents.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No failure events</p>
          ) : (
            <div className="space-y-4">
              {failureEvents.map((event) => (
                <div
                  key={event.id}
                  className={`rounded-lg p-4 border-l-4 ${
                    event.resolved
                      ? 'bg-gray-700 border-gray-600'
                      : 'bg-red-900 bg-opacity-20 border-red-500'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${getSeverityColor(event.severity)}`}>
                          {event.severity.toUpperCase()}
                        </span>
                        <span className="text-sm text-gray-400">{event.failureType}</span>
                        <span className="text-xs text-gray-500">
                          {new Date(event.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-white mb-2">{event.details}</p>
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-400">Node: {event.nodeId}</p>
                        {event.resolved && (
                          <span className="text-xs text-green-400 flex items-center gap-1">
                            <CheckCircle size={14} /> Resolved
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { nodesApi } from '../services/api';
import { Node, NodeMetrics } from '../types';
import { Plus, Trash2 } from 'lucide-react';

export default function NodesPage() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [metrics, setMetrics] = useState<NodeMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', wsEndpoint: '', type: 'relay' as const });

  useEffect(() => {
    loadNodes();
  }, []);

  useEffect(() => {
    if (selectedNode) {
      loadMetrics();
    }
  }, [selectedNode]);

  const loadNodes = async () => {
    try {
      const res = await nodesApi.getAll();
      if (res.data.success) {
        setNodes(res.data.nodes);
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading nodes:', error);
      setLoading(false);
    }
  };

  const loadMetrics = async () => {
    if (!selectedNode) return;
    try {
      const res = await nodesApi.getMetrics(selectedNode.id, 10);
      if (res.data.success) {
        setMetrics(res.data.metrics);
      }
    } catch (error) {
      console.error('Error loading metrics:', error);
    }
  };

  const handleCreateNode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await nodesApi.create(formData);
      if (res.data.success) {
        setNodes([...nodes, res.data.node]);
        setFormData({ name: '', wsEndpoint: '', type: 'relay' });
        setShowForm(false);
      }
    } catch (error) {
      console.error('Error creating node:', error);
    }
  };

  const handleDeleteNode = async (id: string) => {
    if (globalThis.confirm('Are you sure?')) {
      try {
        await nodesApi.delete(id);
        setNodes(nodes.filter(n => n.id !== id));
        if (selectedNode?.id === id) setSelectedNode(null);
      } catch (error) {
        console.error('Error deleting node:', error);
      }
    }
  };

  const handleToggleMonitoring = async (id: string, isMonitoring: boolean) => {
    try {
      if (isMonitoring) {
        await nodesApi.stopMonitoring(id);
      } else {
        await nodesApi.startMonitoring(id);
      }
      await loadNodes();
    } catch (error) {
      console.error('Error toggling monitoring:', error);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Node Management</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-polkadot-pink text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:opacity-90"
        >
          <Plus size={20} /> Add Node
        </button>
      </div>

      {showForm && (
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <form onSubmit={handleCreateNode} className="space-y-4">
            <input
              type="text"
              placeholder="Node Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full bg-gray-700 rounded px-4 py-2 text-white placeholder-gray-400"
              required
            />
            <input
              type="text"
              placeholder="WebSocket Endpoint"
              value={formData.wsEndpoint}
              onChange={(e) => setFormData({ ...formData, wsEndpoint: e.target.value })}
              className="w-full bg-gray-700 rounded px-4 py-2 text-white placeholder-gray-400"
              required
            />
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
              className="w-full bg-gray-700 rounded px-4 py-2 text-white"
            >
              <option value="relay">Relay</option>
              <option value="parachain">Parachain</option>
            </select>
            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-gray-800 rounded-lg p-4">
            <h2 className="text-xl font-bold mb-4">Nodes List</h2>
            <div className="space-y-2">
              {nodes.map((node) => (
                <button
                  key={node.id}
                  onClick={() => setSelectedNode(node)}
                  className={`w-full text-left p-3 rounded-lg cursor-pointer transition ${
                    selectedNode?.id === node.id
                      ? 'bg-polkadot-pink bg-opacity-20 border border-polkadot-pink'
                      : 'bg-gray-700 hover:bg-gray-600'
                  }`}
                >
                  <p className="font-semibold">{node.name}</p>
                  <p className="text-xs text-gray-400">{node.type}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {selectedNode && (
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-800 rounded-lg p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-2xl font-bold">{selectedNode.name}</h2>
                  <p className="text-gray-400 text-sm">{selectedNode.wsEndpoint}</p>
                </div>
                <button
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 size={20} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-gray-400 text-sm">Type</p>
                  <p className="text-lg font-semibold capitalize">{selectedNode.type}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Status</p>
                  <p className="text-lg font-semibold">
                    <span className={`${selectedNode.isStandby ? 'text-yellow-400' : 'text-green-400'}`}>
                      {selectedNode.isStandby ? 'Standby' : 'Active'}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {metrics.length > 0 && (
              <div className="bg-gray-800 rounded-lg p-6">
                <h3 className="text-xl font-bold mb-4">Latest Metrics</h3>
                <div className="space-y-3">
                  {metrics[0] && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-400">CPU Usage</span>
                        <span>{metrics[0].cpuUsage.toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Memory Usage</span>
                        <span>{metrics[0].memoryUsage.toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Block Height</span>
                        <span>{metrics[0].blockHeight}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Peer Count</span>
                        <span>{metrics[0].peerCount}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

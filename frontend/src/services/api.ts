import axios from 'axios';
import {
  Node,
  NodeMetrics,
  Alert,
  FailoverAction,
  HealthCheckResult,
  FailureEvent,
  AlertStats,
  FailoverStats,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Nodes API
export const nodesApi = {
  getAll: () => api.get<{ success: boolean; nodes: Node[] }>('/nodes'),
  getById: (id: string) => api.get<{ success: boolean; node: Node }>(`/nodes/${id}`),
  create: (node: Partial<Node>) => api.post<{ success: boolean; node: Node }>('/nodes', node),
  update: (id: string, node: Partial<Node>) =>
    api.put<{ success: boolean; node: Node }>(`/nodes/${id}`, node),
  delete: (id: string) => api.delete<{ success: boolean; message: string }>(`/nodes/${id}`),
  getHealth: (id: string) =>
    api.get<{ success: boolean; health: HealthCheckResult }>(`/nodes/${id}/health`),
  getMetrics: (id: string, limit = 100, offset = 0) =>
    api.get<{ success: boolean; metrics: NodeMetrics[] }>(`/nodes/${id}/metrics`, {
      params: { limit, offset },
    }),
  startMonitoring: (id: string) =>
    api.post<{ success: boolean; message: string }>(`/nodes/${id}/start-monitoring`),
  stopMonitoring: (id: string) =>
    api.post<{ success: boolean; message: string }>(`/nodes/${id}/stop-monitoring`),
};

// Alerts API
export const alertsApi = {
  getAll: (params?: { nodeId?: string; severity?: string; acknowledged?: boolean; limit?: number; offset?: number }) =>
    api.get<{ success: boolean; alerts: Alert[]; total: number }>('/alerts', { params }),
  getById: (id: string) => api.get<{ success: boolean; alert: Alert }>(`/alerts/${id}`),
  acknowledge: (id: string) =>
    api.post<{ success: boolean; message: string }>(`/alerts/${id}/acknowledge`),
  acknowledgeMultiple: (alertIds: string[]) =>
    api.post<{ success: boolean; message: string }>('/alerts/acknowledge-multiple', { alertIds }),
  delete: (id: string) => api.delete<{ success: boolean; message: string }>(`/alerts/${id}`),
  getStats: (nodeId?: string) =>
    api.get<{ success: boolean; stats: AlertStats }>('/alerts/stats', {
      params: nodeId ? { nodeId } : undefined,
    }),
};

// Failover API
export const failoverApi = {
  getHistory: (params?: { nodeId?: string; limit?: number }) =>
    api.get<{ success: boolean; actions: FailoverAction[]; total: number }>('/failover/history', {
      params,
    }),
  getStats: (nodeId?: string) =>
    api.get<{ success: boolean; stats: FailoverStats }>('/failover/stats', {
      params: nodeId ? { nodeId } : undefined,
    }),
  trigger: (nodeId: string, eventId: string) =>
    api.post<{ success: boolean; action: FailoverAction }>('/failover/trigger', {
      nodeId,
      eventId,
    }),
  getEvents: (params?: { nodeId?: string; resolved?: boolean; limit?: number; offset?: number }) =>
    api.get<{ success: boolean; events: FailureEvent[]; total: number }>('/failover/events', {
      params,
    }),
};

export default api;

export interface PredictionResult {
  nodeId: string;
  timestamp: Date;
  failureProbability: number;
  predictedFailureType?: string;
  timeToFailure?: number; // in seconds
  confidence: number;
}

export interface NodeMetrics {
  nodeId: string;
  timestamp: Date;
  cpuUsage: number;
  memoryUsage: number;
  diskUsage: number;
  networkLatency: number;
  peerCount: number;
  blockHeight: number;
  finalizedBlock: number;
  syncStatus: boolean;
}

export interface Alert {
  id: string;
  nodeId: string;
  timestamp: Date;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  acknowledged: boolean;
}

export interface FailoverAction {
  id: string;
  eventId: string;
  timestamp: Date;
  action: string;
  sourceNodeId: string;
  targetNodeId?: string;
  success: boolean;
  duration: number;
  details: string;
}

export interface HealthCheckResult {
  nodeId: string;
  healthy: boolean;
  checks: {
    cpu: boolean;
    memory: boolean;
    disk: boolean;
    network: boolean;
    peers: boolean;
    sync: boolean;
  };
  timestamp: Date;
}

export interface NodeConfig {
  id: string;
  name: string;
  wsEndpoint: string;
  type: string;
  isStandby: boolean;
  parachainId?: number;
}

export interface FailureEvent {
  id: string;
  nodeId: string;
  timestamp: Date;
  failureType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details: string;
  resolved: boolean;
}

export interface Node {
  id: string;
  name: string;
  wsEndpoint: string;
  type: string;
  isStandby: boolean;
  parachainId?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AlertStats {
  total: number;
  unacknowledged: number;
  bySeverity: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
}

export interface FailoverStats {
  total: number;
  successful: number;
  failed: number;
  averageDuration: number;
}
export interface NodeConfig {
  id: string;
  name: string;
  wsEndpoint: string;
  type: 'relay' | 'parachain';
  isStandby: boolean;
  parachainId?: number;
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

export interface TelemetryData {
  nodeId: string;
  timestamp: Date;
  peers: number;
  txpoolSize: number;
  blockTime: number;
  finalityLag: number;
  bestBlock: number;
  finalizedBlock: number;
}

export interface FailureEvent {
  id: string;
  nodeId: string;
  timestamp: Date;
  failureType: FailureType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details: string;
  resolved: boolean;
}

export enum FailureType {
  CPU_OVERLOAD = 'CPU_OVERLOAD',
  MEMORY_OVERLOAD = 'MEMORY_OVERLOAD',
  NETWORK_LATENCY = 'NETWORK_LATENCY',
  PEER_DISCONNECTION = 'PEER_DISCONNECTION',
  SYNC_FAILURE = 'SYNC_FAILURE',
  NODE_CRASH = 'NODE_CRASH',
  FINALITY_LAG = 'FINALITY_LAG'
}

export interface FailoverAction {
  id: string;
  eventId: string;
  timestamp: Date;
  action: 'restart' | 'switch_standby' | 'cross_chain_failover';
  sourceNodeId: string;
  targetNodeId?: string;
  success: boolean;
  duration: number;
  details: string;
}

export interface Alert {
  id: string;
  nodeId: string;
  timestamp: Date;
  type: FailureType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  acknowledged: boolean;
}

export interface HealthCheckResult {
  nodeId: string;
  healthy: boolean;
  checks: {
    apiConnection: boolean;
    peerCount: boolean;
    syncStatus: boolean;
    systemResources: boolean;
  };
  issues: string[];
}

export interface PredictionResult {
  nodeId: string;
  timestamp: Date;
  failureProbability: number;
  predictedFailureType?: FailureType;
  timeToFailure?: number; // in seconds
  confidence: number;
}

export interface WebSocketMessage {
  type: 'metrics' | 'alert' | 'failover' | 'health';
  data: NodeMetrics | Alert | FailoverAction | HealthCheckResult;
}

export interface FailoverResult {
  success: boolean;
  action: string;
  duration_ms: number;
  details: string;
}

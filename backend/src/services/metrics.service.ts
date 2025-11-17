import * as si from 'systeminformation';
import { NodeMetrics } from '../types';
import logger from '../config/logger';
import polkadotService from './polkadot.service';

export class MetricsService {
  async collectNodeMetrics(nodeId: string): Promise<NodeMetrics | null> {
    try {
      // Get system metrics
      const [cpu, mem, disk, networkStats] = await Promise.all([
        si.currentLoad(),
        si.mem(),
        si.fsSize(),
        si.networkStats(),
      ]);

      // Get blockchain metrics from Polkadot
      const telemetryData = await polkadotService.getTelemetryData(nodeId);
      const blockHeight = await polkadotService.getBlockHeight(nodeId);
      const peerCount = await polkadotService.getPeerCount(nodeId);

      if (!telemetryData || blockHeight === null || peerCount === null) {
        logger.warn(`Incomplete metrics for node ${nodeId}`);
        return null;
      }

      const metrics: NodeMetrics = {
        nodeId,
        timestamp: new Date(),
        cpuUsage: parseFloat(cpu.currentLoad.toFixed(2)),
        memoryUsage: parseFloat(((mem.used / mem.total) * 100).toFixed(2)),
        diskUsage: disk.length > 0 ? parseFloat(disk[0].use.toFixed(2)) : 0,
        networkLatency: this.calculateNetworkLatency(networkStats),
        peerCount,
        blockHeight,
        finalizedBlock: telemetryData.finalizedBlock,
        syncStatus: await polkadotService.getNodeHealth(nodeId),
      };

      return metrics;
    } catch (error) {
      logger.error(`Error collecting metrics for node ${nodeId}:`, error);
      return null;
    }
  }

  private calculateNetworkLatency(networkStats: si.Systeminformation.NetworkStatsData[]): number {
    if (!networkStats || networkStats.length === 0) {
      return 0;
    }

    // Simple estimation based on network interface stats
    // In production, this should be replaced with actual ping measurements
    const primaryInterface = networkStats[0];
    const latency = primaryInterface.ms || 0;
    return Math.round(latency);
  }

  async getAverageMetrics(
    nodeId: string,
    durationMinutes: number = 5
  ): Promise<Partial<NodeMetrics> | null> {
    try {
      // This would query the database for historical metrics
      // For now, returning null - will be implemented with database queries
      return null;
    } catch (error) {
      logger.error(`Error getting average metrics for node ${nodeId}:`, error);
      return null;
    }
  }

  async getMetricsTrend(
    nodeId: string,
    metric: keyof NodeMetrics,
    durationHours: number = 24
  ): Promise<Array<{ timestamp: Date; value: number }> | null> {
    try {
      // This would query the database for historical trends
      // For now, returning null - will be implemented with database queries
      return null;
    } catch (error) {
      logger.error(`Error getting metrics trend for node ${nodeId}:`, error);
      return null;
    }
  }
}

export default new MetricsService();

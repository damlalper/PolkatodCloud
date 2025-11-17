use crate::NodeMetrics;
use sysinfo::{System, SystemExt, ProcessExt, CpuExt, DiskExt, NetworkExt, Pid, PidExt}; // Added PidExt
use std::time::{Duration, Instant};
use tokio::time::sleep;

pub struct SystemMonitor {
    system: System,
    last_measurement: Instant,
}

impl SystemMonitor {
    pub fn new() -> Self {
        let mut system = System::new_all();
        system.refresh_all();

        Self {
            system,
            last_measurement: Instant::now(),
        }
    }

    pub async fn get_system_metrics(&mut self) -> SystemMetrics {
        // Refresh system information
        self.system.refresh_all();

        let cpu_usage = self.system.global_cpu_info().cpu_usage();
        let total_memory = self.system.total_memory();
        let used_memory = self.system.used_memory();
        let memory_usage = (used_memory as f64 / total_memory as f64) * 100.0;

        // Calculate disk usage (simplified - uses first disk)
        let disk_usage = if let Some(disk) = self.system.disks().first() {
            let total_space = disk.total_space();
            let available_space = disk.available_space();
            let used_space = total_space - available_space;
            (used_space as f64 / total_space as f64) * 100.0
        } else {
            0.0
        };

        // Network latency (simplified - would need actual measurement)
        let network_latency = self.measure_network_latency().await;

        SystemMetrics {
            cpu_usage: cpu_usage as f64,
            memory_usage,
            disk_usage,
            network_latency,
            timestamp: chrono::Utc::now().timestamp(),
        }
    }

    pub async fn get_node_metrics(&mut self, node_id: &str, process_id: Option<u32>) -> Option<NodeMetrics> {
        self.system.refresh_all();

        let mut metrics = if let Some(pid) = process_id {
            // Use Pid::from
            if let Some(process) = self.system.process(Pid::from_raw(pid as i32)) {
                let cpu_usage = process.cpu_usage();
                let memory_usage = (process.memory() as f64 / self.system.total_memory() as f64) * 100.0;

                Some(NodeMetrics {
                    node_id: node_id.to_string(),
                    cpu_usage: cpu_usage as f64,
                    memory_usage,
                    disk_usage: 0.0, // Would need process-specific disk monitoring
                    network_latency: 0, // Would need network monitoring per process
                    peer_count: 0, // This would come from Polkadot API
                    block_height: 0, // This would come from Polkadot API
                    finalized_block: 0, // This would come from Polkadot API
                    sync_status: true, // This would come from Polkadot API
                })
            } else {
                None
            }
        } else {
            None
        };

        // If we have process-specific metrics, enhance with system-wide network latency
        if let Some(ref mut m) = metrics {
            m.network_latency = self.measure_network_latency().await;
        }

        metrics
    }

    async fn measure_network_latency(&self) -> i32 {
        // Simplified latency measurement - in real implementation,
        // this would ping a known endpoint or measure actual network response time
        // For demo purposes, return a mock value
        50 // milliseconds
    }

    pub fn get_process_list(&self) -> Vec<ProcessInfo> {
        self.system.processes().iter().map(|(pid, process)| {
            ProcessInfo {
                pid: pid.as_u32(), // Use as_u32()
                name: process.name().to_string(),
                cpu_usage: process.cpu_usage() as f64,
                memory_usage: process.memory() as u64,
                status: format!("{:?}", process.status()),
            }
        }).collect()
    }

    pub fn get_system_info(&self) -> SystemInfo {
        SystemInfo {
            os: self.system.name().unwrap_or_default(),
            kernel_version: self.system.kernel_version().unwrap_or_default(),
            os_version: self.system.os_version().unwrap_or_default(),
            host_name: self.system.host_name().unwrap_or_default(),
            total_memory: self.system.total_memory(),
            total_swap: self.system.total_swap(),
            cpu_count: self.system.cpus().len(),
        }
    }
}

#[derive(serde::Serialize, serde::Deserialize, Debug)]
pub struct SystemMetrics {
    pub cpu_usage: f64,
    pub memory_usage: f64,
    pub disk_usage: f64,
    pub network_latency: i32,
    pub timestamp: i64,
}

#[derive(serde::Serialize, serde::Deserialize, Debug)]
pub struct ProcessInfo {
    pub pid: u32,
    pub name: String,
    pub cpu_usage: f64,
    pub memory_usage: u64,
    pub status: String,
}

#[derive(serde::Serialize, serde::Deserialize, Debug)]
pub struct SystemInfo {
    pub os: String,
    pub kernel_version: String,
    pub os_version: String,
    pub host_name: String,
    pub total_memory: u64,
    pub total_swap: u64,
    pub cpu_count: usize,
}

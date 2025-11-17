use crate::{NodeConfig, FailoverResult};
use std::collections::HashMap;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};
use tokio::time::timeout;
use log::{info, error, warn};
use sysinfo::{Pid, System, SystemExt}; // Added sysinfo uses

// Import ProcessManager
use crate::process_manager::ProcessManager;

pub struct NodeManager {
    running_nodes: HashMap<String, NodeProcess>,
    standby_nodes: HashMap<String, NodeConfig>,
    process_manager: ProcessManager, // Add ProcessManager to NodeManager
    system: System, // Add sysinfo::System instance
}

#[derive(Clone)]
struct NodeProcess {
    config: NodeConfig,
    process_id: u32,
    start_time: Instant,
    restart_count: u32,
}

impl NodeManager {
    pub fn new() -> Self {
        Self {
            running_nodes: HashMap::new(),
            standby_nodes: HashMap::new(),
            process_manager: ProcessManager::new(), // Initialize ProcessManager
            system: System::new_all(), // Initialize System
        }
    }

    pub async fn start_node(&mut self, config: NodeConfig) -> Result<(), String> {
        info!("Starting node: {} ({})", config.name, config.id);

        // Check if node is already running
        if self.running_nodes.contains_key(&config.id) {
            return Err(format!("Node {} is already running", config.id));
        }

        // Build command based on node type
        let command = self.build_node_command(&config)?;

        // Start the process
        match self.spawn_node_process(command).await {
            Ok(process_id) => {
                let node_process = NodeProcess {
                    config: config.clone(),
                    process_id,
                    start_time: Instant::now(),
                    restart_count: 0,
                };

                self.running_nodes.insert(config.id.clone(), node_process);
                info!("Node {} started successfully with PID {}", config.name, process_id);
                Ok(())
            }
            Err(e) => {
                error!("Failed to start node {}: {}", config.name, e);
                Err(e)
            }
        }
    }

    pub async fn stop_node(&mut self, node_id: &str) -> Result<(), String> {
        if let Some(node_process) = self.running_nodes.remove(node_id) {
            info!("Stopping node: {}", node_process.config.name);

            // Kill the process using ProcessManager
            match self.process_manager.kill_process(node_process.process_id as i32, false) {
                Ok(_) => {
                    info!("Node {} stopped successfully", node_process.config.name);
                    Ok(())
                }
                Err(e) => {
                    error!("Failed to stop node {}: {}", node_process.config.name, e);
                    Err(e)
                }
            }
        } else {
            Err(format!("Node {} is not running", node_id))
        }
    }

    pub async fn restart_node(&mut self, node_id: &str) -> FailoverResult {
        let start_time = Instant::now();

        // Take a clone of the config before mutable borrow for `kill_process`
        let node_config_clone = match self.running_nodes.get(node_id) {
            Some(np) => np.config.clone(),
            None => {
                return FailoverResult {
                    success: false,
                    action: "restart".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Node {} is not running", node_id),
                };
            }
        };

        // Now get mutable access to the node_process
        let node_process = self.running_nodes.get_mut(node_id).unwrap(); // We know it exists from above

        info!("Restarting node: {}", node_process.config.name);

        // Increment restart count
        node_process.restart_count += 1;

        // Stop the current process using ProcessManager
        if let Err(e) = self.process_manager.kill_process(node_process.process_id as i32, false) {
            return FailoverResult {
                success: false,
                action: "restart".to_string(),
                duration_ms: start_time.elapsed().as_millis() as u64,
                details: format!("Failed to stop process: {}", e),
            };
        }

        // Start new process using the cloned config
        let command = match self.build_node_command(&node_config_clone) {
            Ok(cmd) => cmd,
            Err(e) => {
                return FailoverResult {
                    success: false,
                    action: "restart".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Failed to build command: {}", e),
                };
            }
        };

        match self.spawn_node_process(command).await {
            Ok(new_pid) => {
                node_process.process_id = new_pid;
                node_process.start_time = Instant::now();

                FailoverResult {
                    success: true,
                    action: "restart".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Node restarted successfully with PID {}", new_pid),
                }
            }
            Err(e) => {
                FailoverResult {
                    success: false,
                    action: "restart".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Failed to restart process: {}", e),
                }
            }
        }
    }

    pub async fn switch_to_standby(&mut self, source_node_id: &str, target_node_id: &str) -> FailoverResult {
        let start_time = Instant::now();

        // Check if target node is available as standby
        let target_config = match self.standby_nodes.get(target_node_id) {
            Some(config) => config.clone(),
            None => {
                return FailoverResult {
                    success: false,
                    action: "switch_standby".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Standby node {} not found", target_node_id),
                };
            }
        };

        // Stop source node
        if let Err(e) = self.stop_node(source_node_id).await {
            return FailoverResult {
                success: false,
                action: "switch_standby".to_string(),
                duration_ms: start_time.elapsed().as_millis() as u64,
                details: format!("Failed to stop source node: {}", e),
            };
        }

        // Start target node
        match self.start_node(target_config).await {
            Ok(_) => {
                FailoverResult {
                    success: true,
                    action: "switch_standby".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Switched from {} to standby node {}", source_node_id, target_node_id),
                }
            }
            Err(e) => {
                FailoverResult {
                    success: false,
                    action: "switch_standby".to_string(),
                    duration_ms: start_time.elapsed().as_millis() as u64,
                    details: format!("Failed to start standby node: {}", e),
                }
            }
        }
    }

    pub async fn get_node_status(&self, node_id: &str) -> Result<NodeStatus, String> {
        self.system.refresh_processes(); // Refresh system processes for is_process_running
        match self.running_nodes.get(node_id) {
            Some(node_process) => {
                let uptime = node_process.start_time.elapsed().as_secs();
                let is_running = self.is_process_running(node_process.process_id as i32);

                Ok(NodeStatus {
                    node_id: node_id.to_string(),
                    is_running,
                    uptime,
                    restart_count: node_process.restart_count,
                    process_id: node_process.process_id,
                })
            }
            None => Err(format!("Node {} is not managed by this manager", node_id)),
        }
    }

    pub fn register_standby_node(&mut self, config: NodeConfig) {
        self.standby_nodes.insert(config.id.clone(), config);
    }

    pub fn unregister_standby_node(&mut self, node_id: &str) {
        self.standby_nodes.remove(node_id);
    }

    fn build_node_command(&self, config: &NodeConfig) -> Result<Vec<String>, String> {
        match config.node_type.as_str() {
            "relay" => {
                // Polkadot relay chain command
                Ok(vec![
                    "./polkadot".to_string(),
                    "--chain=polkadot".to_string(),
                    format!("--ws-port={}", self.extract_port(&config.ws_endpoint)?),
                    "--rpc-external".to_string(),
                    "--ws-external".to_string(),
                    "--validator".to_string(),
                ])
            }
            "parachain" => {
                // Substrate parachain command
                let parachain_id = config.parachain_id
                    .ok_or("Parachain ID required for parachain nodes")?;

                Ok(vec![
                    "./target/release/node-template".to_string(),
                    format!("--chain=parachain-{}", parachain_id),
                    format!("--ws-port={}", self.extract_port(&config.ws_endpoint)?),
                    "--rpc-external".to_string(),
                    "--ws-external".to_string(),
                    "--collator".to_string(),
                ])
            }
            _ => Err(format!("Unknown node type: {}", config.node_type)),
        }
    }

    fn extract_port(&self, ws_endpoint: &str) -> Result<u16, String> {
        // Extract port from ws://host:port format
        if let Some(port_str) = ws_endpoint.split(':').nth(2) {
            port_str.parse::<u16>().map_err(|_| "Invalid port number".to_string())
        } else {
            Err("Invalid WebSocket endpoint format".to_string())
        }
    }

    async fn spawn_node_process(&self, command: Vec<String>) -> Result<u32, String> {
        if command.is_empty() {
            return Err("Empty command".to_string());
        }

        let mut cmd = Command::new(&command[0]);
        cmd.args(&command[1..]);
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());

        match cmd.spawn() {
            Ok(child) => {
                info!("Spawned process with PID: {}", child.id());
                Ok(child.id())
            }
            Err(e) => Err(format!("Failed to spawn process: {}", e)),
        }
    }

    // Moved kill_process logic to ProcessManager

    fn is_process_running(&self, pid: i32) -> bool {
        self.system.refresh_processes(); // Ensure process list is up-to-date
        self.system.process(Pid::from_raw(pid)).is_some()
    }
}

#[derive(serde::Serialize, serde::Deserialize)]
pub struct NodeStatus {
    pub node_id: String,
    pub is_running: bool,
    pub uptime: u64,
    pub restart_count: u32,
    pub process_id: u32,
}
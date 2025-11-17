use std::collections::HashMap;
use std::process::{Command, Stdio};
use sysinfo::{System, SystemExt, ProcessExt, Signal, Pid, CpuExt, PidExt}; // Added PidExt
use log::{info, warn, error};

pub struct ProcessManager {
    system: System,
}

impl ProcessManager {
    pub fn new() -> Self {
        Self {
            system: System::new(),
        }
    }



    pub fn get_process_info(&mut self, pid: i32) -> Option<ProcessInfo> {
        // Use Pid::from
        if let Some(process) = self.system.process(Pid::from(pid as isize)) {
            Some(ProcessInfo {
                pid: pid as u32,
                name: process.name().to_string(),
                cpu_usage: process.cpu_usage() as f64,
                memory_usage: process.memory(),
                status: format!("{:?}", process.status()),
                start_time: process.start_time(),
                run_time: process.run_time(),
                exe: process.exe().to_string_lossy().to_string(),
                cmd: process.cmd().join(" "),
                environ: process.environ().join("\n"),
            })
        } else {
            None
        }
    }

    pub fn get_all_processes(&mut self) -> Vec<ProcessInfo> {
        self.system.refresh_processes();

        self.system.processes().iter().map(|(pid, process)| {
            ProcessInfo {
                pid: pid.as_u32(), // Use as_u32()
                name: process.name().to_string(),
                cpu_usage: process.cpu_usage() as f64,
                memory_usage: process.memory(),
                status: format!("{:?}", process.status()),
                start_time: process.start_time(),
                run_time: process.run_time(),
                exe: process.exe().to_string_lossy().to_string(),
                cmd: process.cmd().join(" "),
                environ: process.environ().join("\n"),
            }
        }).collect()
    }

    pub fn kill_process(&mut self, pid: i32, force: bool) -> Result<(), String> {
        // Use Pid::from
        if let Some(process) = self.system.process(Pid::from(pid as isize)) {
            let signal = if force { Signal::Kill } else { Signal::Term };

            match process.kill_with(signal) { // Use kill_with
                Some(true) => { // Updated match
                    info!("Successfully sent {} signal to process {}", if force { "KILL" } else { "TERM" }, pid);
                    Ok(())
                }
                _ => { // Handle Some(false) or None
                    Err(format!("Failed to send signal to process {}", pid))
                }
            }
        } else {
            Err(format!("Process {} not found", pid))
        }
    }

    pub fn find_processes_by_name(&mut self, name: &str) -> Vec<ProcessInfo> {
        self.system.refresh_processes();

        self.system.processes().iter()
            .filter(|(_, process)| process.name().contains(name))
            .map(|(pid, process)| {
                ProcessInfo {
                    pid: pid.as_u32(), // Use as_u32()
                    name: process.name().to_string(),
                    cpu_usage: process.cpu_usage() as f64,
                    memory_usage: process.memory(),
                    status: format!("{:?}", process.status()),
                    start_time: process.start_time(),
                    run_time: process.run_time(),
                    exe: process.exe().to_string_lossy().to_string(),
                    cmd: process.cmd().join(" "),
                    environ: process.environ().join("\n"),
                }
            })
            .collect()
    }

    pub fn get_process_tree(&mut self, root_pid: i32) -> Vec<ProcessInfo> {
        self.system.refresh_processes();
        let mut result = Vec::new();
        let mut visited = std::collections::HashSet::new();

        self.build_process_tree(root_pid, &mut result, &mut visited);
        result
    }

    fn build_process_tree(&self, pid: i32, result: &mut Vec<ProcessInfo>, visited: &mut std::collections::HashSet<i32>) {
        if visited.contains(&pid) {
            return;
        }

        visited.insert(pid);

        if let Some(process) = self.system.process(Pid::from(pid as isize)) { // Use Pid::from
            result.push(ProcessInfo {
                pid: pid as u32,
                name: process.name().to_string(),
                cpu_usage: process.cpu_usage() as f64,
                memory_usage: process.memory(),
                status: format!("{:?}", process.status()),
                start_time: process.start_time(),
                run_time: process.run_time(),
                exe: process.exe().to_string_lossy().to_string(),
                cmd: process.cmd().join(" "),
                environ: process.environ().join("\n"),
            });

            // Recursively add children (if supported by sysinfo)
            // Note: sysinfo may not support parent PID on all platforms
        }
    }

    pub fn get_system_process_stats(&mut self) -> SystemProcessStats {
        self.system.refresh_processes();

        let total_processes = self.system.processes().len();
        let running_processes = self.system.processes().iter()
            .filter(|(_, p)| format!("{:?}", p.status()) == "Run")
            .count();

        let total_cpu = self.system.global_cpu_info().cpu_usage();
        let total_memory = self.system.used_memory();

        SystemProcessStats {
            total_processes,
            running_processes,
            total_cpu_usage: total_cpu as f64,
            total_memory_usage: total_memory,
        }
    }
}

#[derive(serde::Serialize, serde::Deserialize, Debug)]
pub struct ProcessInfo {
    pub pid: u32,
    pub name: String,
    pub cpu_usage: f64,
    pub memory_usage: u64,
    pub status: String,
    pub start_time: u64,
    pub run_time: u64,
    pub exe: String,
    pub cmd: String,
    pub environ: String,
}

#[derive(serde::Serialize, serde::Deserialize, Debug)]
pub struct SystemProcessStats {
    pub total_processes: usize,
    pub running_processes: usize,
    pub total_cpu_usage: f64,
    pub total_memory_usage: u64,
}

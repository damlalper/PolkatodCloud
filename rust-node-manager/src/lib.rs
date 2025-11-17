use neon::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json;
use std::sync::{Arc, Mutex};
use tokio::runtime::Runtime;

mod node_manager;
mod process_manager;
mod system_monitor;

use node_manager::NodeManager;
use process_manager::ProcessManager;
use system_monitor::SystemMonitor;

// --- Data Structures ---

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct NodeConfig {
    pub id: String,
    pub name: String,
    pub ws_endpoint: String,
    pub node_type: String, // "relay" or "parachain"
    pub is_standby: bool,
    pub parachain_id: Option<u32>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct NodeMetrics {
    pub node_id: String,
    pub cpu_usage: f64,
    pub memory_usage: f64,
    pub disk_usage: f64,
    pub network_latency: i32,
    pub peer_count: i32,
    pub block_height: i64,
    pub finalized_block: i64,
    pub sync_status: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct FailoverResult {
    pub success: bool,
    pub action: String,
    pub duration_ms: u64,
    pub details: String,
}

// Wrapper struct to hold the Tokio runtime and managers
pub struct NodeManagerWrapper {
    runtime: Arc<Runtime>,
    node_manager: Arc<Mutex<NodeManager>>,
    system_monitor: Arc<Mutex<SystemMonitor>>,
    process_manager: Arc<Mutex<ProcessManager>>,
}

// Required by Neon to manage the lifecycle of the Rust object.
impl Finalize for NodeManagerWrapper {}

impl NodeManagerWrapper {
    fn new() -> Self {
        let runtime = Arc::new(Runtime::new().unwrap());
        let node_manager = Arc::new(Mutex::new(NodeManager::new()));
        let system_monitor = Arc::new(Mutex::new(SystemMonitor::new()));
        let process_manager = Arc::new(Mutex::new(ProcessManager::new()));

        Self {
            runtime,
            node_manager,
            system_monitor,
            process_manager,
        }
    }
}

// Helper to convert a serializable Rust struct to a JsValue
fn to_js_value<'a, C, T>(cx: &mut C, value: &T) -> JsResult<'a, JsValue>
where
    C: Context<'a>,
    T: Serialize,
{
    let json_string =
        serde_json::to_string(value).map_err(|e| cx.throw_error::<JsValue, _>(e.to_string()).unwrap_err())?;
    let js_string = cx.string(json_string);
    let global = cx.global();
    let json_obj = global.get::<JsObject, _, _>(cx, "JSON")?;
    let parse_func = json_obj.get::<JsFunction, _, _>(cx, "parse")?;
    parse_func.call(cx, global, vec![js_string.upcast()])
}


// --- Neon Class Methods ---

// The constructor for our JsNodeManager class
fn constructor(mut cx: FunctionContext) -> JsResult<JsUndefined> {
    let manager = NodeManagerWrapper::new();
    let this_js_box = JsBox::new(&mut cx, manager);
    cx.this().set_inner(&mut cx, this_js_box)?; // Store the Rust struct inside the JsBox
    Ok(cx.undefined())
}

// Helper to get a reference to NodeManagerWrapper from JsBox
fn get_node_manager_wrapper_from_this<'a>(
    cx: &mut FunctionContext<'a>,
) -> NeonResult<std::cell::Ref<'a, NodeManagerWrapper>> {
    let this = cx.this();
    let js_box = this.downcast_or_throw::<JsBox<NodeManagerWrapper>, _>(cx)?;
    Ok(js_box.borrow())
}

fn get_system_metrics(mut cx: FunctionContext) -> JsResult<JsValue> {
    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let runtime = manager_wrapper.runtime.clone();
    let mut system_monitor = manager_wrapper.system_monitor.lock().unwrap();

    let result = runtime.block_on(async { system_monitor.get_system_metrics().await });

    to_js_value(&mut cx, &result)
}

fn start_node(mut cx: FunctionContext) -> JsResult<JsValue> {
    let node_config_json = cx.argument::<JsString>(0)?.value(&mut cx);
    let node_config: NodeConfig = serde_json::from_str(&node_config_json).unwrap();

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let runtime = manager_wrapper.runtime.clone();
    let mut node_manager = manager_wrapper.node_manager.lock().unwrap();

    let result = runtime.block_on(async { node_manager.start_node(node_config).await });

    to_js_value(&mut cx, &result)
}

fn stop_node(mut cx: FunctionContext) -> JsResult<JsValue> {
    let node_id = cx.argument::<JsString>(0)?.value(&mut cx);

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let runtime = manager_wrapper.runtime.clone();
    let mut node_manager = manager_wrapper.node_manager.lock().unwrap();

    let result = runtime.block_on(async { node_manager.stop_node(&node_id).await });

    to_js_value(&mut cx, &result)
}

fn restart_node(mut cx: FunctionContext) -> JsResult<JsValue> {
    let node_id = cx.argument::<JsString>(0)?.value(&mut cx);

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let runtime = manager_wrapper.runtime.clone();
    let mut node_manager = manager_wrapper.node_manager.lock().unwrap();

    let result = runtime.block_on(async { node_manager.restart_node(&node_id).await });

    to_js_value(&mut cx, &result)
}

fn switch_to_standby(mut cx: FunctionContext) -> JsResult<JsValue> {
    let source_node_id = cx.argument::<JsString>(0)?.value(&mut cx);
    let target_node_id = cx.argument::<JsString>(1)?.value(&mut cx);

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let runtime = manager_wrapper.runtime.clone();
    let mut node_manager = manager_wrapper.node_manager.lock().unwrap();

    let result = runtime.block_on(
        async { node_manager.switch_to_standby(&source_node_id, &target_node_id).await },
    );

    to_js_value(&mut cx, &result)
}

fn get_node_status(mut cx: FunctionContext) -> JsResult<JsValue> {
    let node_id = cx.argument::<JsString>(0)?.value(&mut cx);

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let runtime = manager_wrapper.runtime.clone();
    let node_manager = manager_wrapper.node_manager.lock().unwrap();

    let result = runtime.block_on(async { node_manager.get_node_status(&node_id).await });

    to_js_value(&mut cx, &result)
}

fn get_process_info(mut cx: FunctionContext) -> JsResult<JsValue> {
    let pid = cx.argument::<JsNumber>(0)?.value(&mut cx) as i32;

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let mut process_manager = manager_wrapper.process_manager.lock().unwrap();

    let result = process_manager.get_process_info(pid);

    to_js_value(&mut cx, &result)
}

fn kill_process(mut cx: FunctionContext) -> JsResult<JsValue> {
    let pid = cx.argument::<JsNumber>(0)?.value(&mut cx) as i32;
    let force = cx.argument::<JsBoolean>(1)?.value(&mut cx);

    let manager_wrapper = get_node_manager_wrapper_from_this(&mut cx)?;
    let mut process_manager = manager_wrapper.process_manager.lock().unwrap();

    let result = process_manager.kill_process(pid, force);

    to_js_value(&mut cx, &result)
}

// --- Module Export ---

#[neon::main]
fn main(mut cx: ModuleContext) -> NeonResult<()> {
    // Create a new JavaScript class constructor that will wrap our Rust NodeManagerWrapper
    let nm_constructor = JsFunction::new(&mut cx, constructor)?;
    let nm_prototype = cx.empty_object();

    nm_prototype.set(&mut cx, "getSystemMetrics", JsFunction::new(&mut cx, get_system_metrics)?)?;
    nm_prototype.set(&mut cx, "startNode", JsFunction::new(&mut cx, start_node)?)?;
    nm_prototype.set(&mut cx, "stopNode", JsFunction::new(&mut cx, stop_node)?)?;
    nm_prototype.set(&mut cx, "restartNode", JsFunction::new(&mut cx, restart_node)?)?;
    nm_prototype.set(&mut cx, "switchToStandby", JsFunction::new(&mut cx, switch_to_standby)?)?;
    nm_prototype.set(&mut cx, "getNodeStatus", JsFunction::new(&mut cx, get_node_status)?)?;
    nm_prototype.set(&mut cx, "getProcessInfo", JsFunction::new(&mut cx, get_process_info)?)?;
    nm_prototype.set(&mut cx, "killProcess", JsFunction::new(&mut cx, kill_process)?)?;

    nm_constructor.set(&mut cx, "prototype", nm_prototype)?;

    // Export the constructor as the 'NodeManager' class
    cx.export_value("NodeManager", nm_constructor)?;

    Ok(())
}

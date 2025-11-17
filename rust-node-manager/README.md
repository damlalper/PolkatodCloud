# Rust Node Manager

High-performance Rust implementation for node management, system monitoring, and process control.

## Features

- **Node Management**: Start, stop, restart, and manage Polkadot/Substrate nodes
- **System Monitoring**: Real-time CPU, memory, disk, and network metrics
- **Process Management**: Process control and monitoring capabilities
- **Neon Bindings**: Full Node.js integration via Neon

## Building

This module uses Neon to create Node.js bindings. To build:

```bash
cd rust-node-manager
cargo build --release
```

For Neon module build:

```bash
npm install -g neon-cli
neon build --release
```

## Usage

The module exports a `NodeManager` class that can be used in Node.js:

```javascript
const { NodeManager } = require('./rust-node-manager');

const manager = new NodeManager();

// Get system metrics
const metrics = manager.getSystemMetrics();

// Start a node
const config = {
  id: "node-1",
  name: "Polkadot Node",
  ws_endpoint: "ws://localhost:9944",
  node_type: "relay",
  is_standby: false
};
manager.startNode(JSON.stringify(config));

// Get node status
const status = manager.getNodeStatus("node-1");
```

## Current Status

- ✅ Neon bindings implemented
- ✅ All core methods exported
- ✅ Mock implementation available in `backend/src/services/rust.service.ts`
- ⚠️ Production build requires Neon CLI and proper Node.js addon setup

## Note

Currently, the backend uses a mock implementation. To use the actual Rust implementation:

1. Build the Neon module
2. Update `backend/src/services/rust.service.ts` to load the actual module
3. Ensure proper error handling for production use



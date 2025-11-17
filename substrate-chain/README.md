# SFNS Blockchain - Substrate-based Custom Chain

This is a **custom Substrate blockchain** built with Polkadot SDK for failover and node management use cases that cannot be realized through smart contracts.

## 🎯 Purpose

This blockchain provides on-chain storage and management for:
- Node registry and status
- Failover actions and history
- Metrics storage and aggregation
- Decentralized failover coordination

## 🏗️ Architecture

Built using **Substrate SDK** with custom pallets:
- `sfns-node-registry` - On-chain node registration and management
- `sfns-failover` - Failover action recording and coordination
- `sfns-metrics` - Metrics storage and aggregation

## 🚀 Quick Start

```bash
# Install Substrate prerequisites
curl https://getsubstrate.io -sSf | bash -s -- --fast

# Build the blockchain
cd substrate-chain
cargo build --release

# Run local node
./target/release/sfns-chain --dev
```

## 📦 Custom Pallets

### Node Registry Pallet
- Register nodes on-chain
- Update node status
- Query node information

### Failover Pallet
- Record failover actions
- Coordinate failover between nodes
- Store failover history

### Metrics Pallet
- Store aggregated metrics
- Query historical data
- Enable on-chain analytics

## 🔗 Integration

This blockchain can be:
- Deployed as a standalone chain
- Connected to Polkadot as a parachain
- Used for decentralized failover coordination


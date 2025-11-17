#!/bin/bash

# SFNS Demo Setup Script
# This script sets up a complete demo environment for the Smart Failover Node System

set -e

echo "🚀 Setting up SFNS Demo Environment"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is installed
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi

    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi

    print_success "Docker and Docker Compose are installed"
}

# Setup environment files
setup_env_files() {
    print_status "Setting up environment files..."

    # Backend .env
    if [ ! -f "backend/.env" ]; then
        cp backend/.env.example backend/.env
        print_success "Created backend/.env"
    else
        print_warning "backend/.env already exists"
    fi

    # Frontend .env
    if [ ! -f "frontend/.env" ]; then
        cp frontend/.env.example frontend/.env
        print_success "Created frontend/.env"
    else
        print_warning "frontend/.env already exists"
    fi
}

# Build and start services
start_services() {
    print_status "Building and starting services with Docker Compose..."

    # Stop any existing containers
    docker-compose down 2>/dev/null || true

    # Build and start services
    docker-compose up -d --build

    print_success "Services started successfully"
}

# Wait for services to be ready
wait_for_services() {
    print_status "Waiting for services to be ready..."

    # Wait for PostgreSQL
    print_status "Waiting for PostgreSQL..."
    for i in {1..30}; do
        if docker-compose exec -T postgres pg_isready -U postgres -h localhost >/dev/null 2>&1; then
            print_success "PostgreSQL is ready"
            break
        fi
        sleep 2
    done

    # Wait for backend
    print_status "Waiting for backend API..."
    for i in {1..30}; do
        if curl -f http://localhost:5000/health >/dev/null 2>&1; then
            print_success "Backend API is ready"
            break
        fi
        sleep 2
    done

    # Wait for frontend
    print_status "Waiting for frontend..."
    for i in {1..30}; do
        if curl -f http://localhost:3000 >/dev/null 2>&1; then
            print_success "Frontend is ready"
            break
        fi
        sleep 2
    done
}

# Setup database
setup_database() {
    print_status "Setting up database..."

    # Run migrations
    if [ -f "scripts/migrate-db.sh" ]; then
        bash scripts/migrate-db.sh
        print_success "Database migrations completed"
    fi

    # Seed database
    if [ -f "scripts/seed-db.sh" ]; then
        bash scripts/seed-db.sh
        print_success "Database seeded with demo data"
    fi
}

# Setup demo nodes
setup_demo_nodes() {
    print_status "Setting up demo nodes..."

    # Wait a bit for the backend to be fully ready
    sleep 5

    # Create demo nodes via API
    print_status "Creating demo Polkadot relay node..."
    curl -X POST http://localhost:5000/api/nodes \
        -H "Content-Type: application/json" \
        -d '{
            "name": "Demo Relay Node",
            "wsEndpoint": "ws://polkadot-node:9944",
            "type": "relay",
            "isStandby": false
        }' 2>/dev/null || print_warning "Could not create relay node (might already exist)"

    print_status "Creating demo parachain node..."
    curl -X POST http://localhost:5000/api/nodes \
        -H "Content-Type: application/json" \
        -d '{
            "name": "Demo Parachain Node",
            "wsEndpoint": "ws://parachain-node:9945",
            "type": "parachain",
            "isStandby": false,
            "parachainId": 1000
        }' 2>/dev/null || print_warning "Could not create parachain node (might already exist)"

    print_status "Creating demo standby node..."
    curl -X POST http://localhost:5000/api/nodes \
        -H "Content-Type: application/json" \
        -d '{
            "name": "Demo Standby Node",
            "wsEndpoint": "ws://standby-node:9946",
            "type": "relay",
            "isStandby": true
        }' 2>/dev/null || print_warning "Could not create standby node (might already exist)"

    print_success "Demo nodes setup completed"
}

# Display access information
display_info() {
    echo ""
    echo "🎉 SFNS Demo Environment Setup Complete!"
    echo ""
    echo "Access URLs:"
    echo "  Frontend Dashboard: http://localhost:3000"
    echo "  Backend API:        http://localhost:5000"
    echo "  API Documentation:  http://localhost:5000/api/docs"
    echo "  Grafana:           http://localhost:3001 (admin/admin)"
    echo "  Prometheus:        http://localhost:9090"
    echo ""
    echo "Demo Commands:"
    echo "  View logs:           docker-compose logs -f"
    echo "  Stop services:       docker-compose down"
    echo "  Restart services:    docker-compose restart"
    echo "  Run tests:           docker-compose exec backend npm test"
    echo ""
    echo "Demo Scenario:"
    echo "  1. Open http://localhost:3000 in your browser"
    echo "  2. Navigate to the Nodes page to see connected nodes"
    echo "  3. Check the Dashboard for real-time metrics"
    echo "  4. Try the Predictions page for ML-based failure prediction"
    echo "  5. Simulate a failure by stopping a node container"
    echo "  6. Watch the automatic failover in action!"
    echo ""
}

# Main execution
main() {
    print_status "Starting SFNS Demo Setup"

    check_docker
    setup_env_files
    start_services
    wait_for_services
    setup_database
    setup_demo_nodes
    display_info

    print_success "SFNS Demo Environment is ready!"
}

# Run main function
main "$@"

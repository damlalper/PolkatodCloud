#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "======================================"
echo "SFNS - Comprehensive Testing Suite"
echo "======================================"

# Function to print status
print_status() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓ $2${NC}"
    else
        echo -e "${RED}✗ $2${NC}"
        exit 1
    fi
}

# Function to check command exists
check_command() {
    if command -v $1 &> /dev/null; then
        echo -e "${GREEN}✓ $1 is installed${NC}"
    else
        echo -e "${RED}✗ $1 is NOT installed${NC}"
        exit 1
    fi
}

echo -e "\n${YELLOW}Checking Prerequisites...${NC}"
check_command node
check_command npm
check_command psql

echo -e "\n${YELLOW}Backend Unit Tests${NC}"
cd backend
npm test -- --testPathPattern=utils
print_status $? "Backend utils tests"

npm test -- --testPathPattern=services
print_status $? "Backend services tests"

npm test -- --testPathPattern=controllers
print_status $? "Backend controllers tests"

echo -e "\n${YELLOW}Frontend Unit Tests${NC}"
cd ../frontend
npm test -- --run
print_status $? "Frontend tests"

echo -e "\n${YELLOW}Linting${NC}"
cd ../backend
npm run lint
print_status $? "Backend linting"

cd ../frontend
npm run lint
print_status $? "Frontend linting"

echo -e "\n${YELLOW}Building${NC}"
cd ../backend
npm run build
print_status $? "Backend build"

cd ../frontend
npm run build
print_status $? "Frontend build"

echo -e "\n${YELLOW}Database Schema Test${NC}"
psql -h localhost -U postgres -d sfns_db -c "\dt" > /dev/null 2>&1
print_status $? "Database connectivity"

echo -e "\n${YELLOW}API Health Check${NC}"
sleep 2
curl -s http://localhost:5000/api/health | grep -q "ok"
print_status $? "Backend API health"

echo -e "\n${GREEN}======================================"
echo "All Tests Completed Successfully!"
echo "======================================${NC}"

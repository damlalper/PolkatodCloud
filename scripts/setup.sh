#!/bin/bash

echo "================================"
echo "SFNS Setup Script"
echo "================================"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js v18+ first."
    exit 1
fi

echo "✅ Node.js $(node --version) detected"

# Check PostgreSQL
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL not detected. You'll need to install it or use Docker."
else
    echo "✅ PostgreSQL detected"
fi

# Setup backend
echo ""
echo "Setting up backend..."
cd backend

if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "✅ Created backend/.env file - Please edit it with your settings"
else
    echo "⚠️  backend/.env already exists"
fi

echo "Installing backend dependencies..."
npm install

echo ""
echo "Setting up frontend..."
cd ../frontend

echo "Installing frontend dependencies..."
npm install

cd ..

echo ""
echo "================================"
echo "Setup Complete!"
echo "================================"
echo ""
echo "Next steps:"
echo "1. Edit backend/.env with your database credentials"
echo "2. Start PostgreSQL database"
echo "3. Setup a Polkadot node (see README.md)"
echo "4. Run 'npm run dev' in both backend and frontend folders"
echo ""
echo "Or use Docker: docker-compose up -d"
echo ""

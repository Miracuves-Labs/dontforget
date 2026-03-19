#!/bin/bash

# Don't Forget Development Startup Script
# This script starts both the backend and mobile app for development

set -e

echo "🚀 Starting Don't Forget Development Environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check if a port is in use
check_port() {
    lsof -ti:$1 >/dev/null 2>&1
}

echo -e "${BLUE}Checking prerequisites...${NC}"

# Check Node.js
if command_exists node; then
    NODE_VERSION=$(node --version)
    echo -e "${GREEN}✅ Node.js: ${NODE_VERSION}${NC}"
else
    echo -e "${RED}❌ Node.js not found. Please install Node.js${NC}"
    exit 1
fi

# Check if nvm is available
if [ -f "$HOME/.nvm/nvm.sh" ]; then
    source "$HOME/.nvm/nvm.sh"
    nvm use 18 >/dev/null 2>&1 || echo -e "${YELLOW}⚠️  Node.js 18 not available via nvm${NC}"
fi

# Check pnpm
if command_exists pnpm; then
    echo -e "${GREEN}✅ pnpm available${NC}"
elif command_exists npm; then
    echo -e "${YELLOW}⚠️  Using npm instead of pnpm${NC}"
else
    echo -e "${RED}❌ Neither pnpm nor npm found${NC}"
    exit 1
fi

# Check if ports are available
echo -e "${BLUE}Checking port availability...${NC}"

if check_port 3001; then
    echo -e "${YELLOW}⚠️  Port 3001 is in use, attempting to free it...${NC}"
    lsof -ti:3001 | xargs kill -9 >/dev/null 2>&1 || true
    sleep 2
fi

if check_port 8081; then
    echo -e "${YELLOW}⚠️  Port 8081 is in use, attempting to free it...${NC}"
    pkill -f "expo\|metro" >/dev/null 2>&1 || true
    sleep 2
fi

echo -e "${GREEN}✅ Ports 3001 and 8081 are available${NC}"

# Start backend server
echo -e "${BLUE}Starting backend server...${NC}"
cd "$(dirname "$0")/apps/server"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing backend dependencies...${NC}"
    npm install
fi

# Start backend in background
PORT=3001 npx nest start --watch &
BACKEND_PID=$!
echo -e "${GREEN}✅ Backend server started (PID: $BACKEND_PID)${NC}"

# Wait for backend to be ready
echo -e "${BLUE}Waiting for backend to be ready...${NC}"
for i in {1..30}; do
    if curl -s http://localhost:3001/api/health >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Backend server is ready!${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}❌ Backend server failed to start${NC}"
        kill $BACKEND_PID >/dev/null 2>&1 || true
        exit 1
    fi
    sleep 1
done

# Start mobile app
echo -e "${BLUE}Starting mobile app...${NC}"
cd "../mobile"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing mobile app dependencies...${NC}"
    npm install
fi

# Clear caches
echo -e "${BLUE}Clearing caches...${NC}"
rm -rf .expo .metro node_modules/.cache >/dev/null 2>&1 || true

echo -e "${GREEN}🎉 Don't Forget Development Environment Ready!${NC}"
echo -e "${BLUE}Backend:${NC} http://localhost:3001/api"
echo -e "${BLUE}Mobile:${NC} Starting Expo..."
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop all services${NC}"
echo ""

# Function to cleanup on exit
cleanup() {
    echo -e "\n${YELLOW}Stopping services...${NC}"
    kill $BACKEND_PID >/dev/null 2>&1 || true
    pkill -f "expo\|metro" >/dev/null 2>&1 || true
    echo -e "${GREEN}✅ All services stopped${NC}"
    exit 0
}

# Set trap to cleanup on script exit
trap cleanup INT TERM EXIT

# Start Expo (this will run in foreground)
npx expo start --clear --ios

# If we reach here, Expo was stopped
cleanup
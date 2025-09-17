#!/bin/bash

# BHS PDF Search - Port Conflict Fix
echo "🔧 BHS PDF Search - Port Conflict Fix"
echo "====================================="

PORT=8081

# Check if port is in use
echo "Checking if port $PORT is in use..."
if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null ; then
    echo "⚠️  Port $PORT is in use by:"
    lsof -Pi :$PORT -sTCP:LISTEN
    
    echo ""
    echo "🔍 Checking for BHS PDF Search processes..."
    ps aux | grep -i "bhs.*pdf.*search" | grep -v grep
    
    echo ""
    echo "Would you like to kill processes using port $PORT? (y/n)"
    read -r response
    
    if [[ "$response" =~ ^[Yy]$ ]]; then
        echo "🔄 Killing processes on port $PORT..."
        sudo lsof -ti:$PORT | xargs kill -9
        echo "✅ Port $PORT should now be free"
    else
        echo "ℹ️  You can manually kill the processes or restart your computer"
    fi
else
    echo "✅ Port $PORT is free"
fi

echo ""
echo "🎯 Next steps:"
echo "1. Try launching the BHS PDF Search app again"
echo "2. If it still doesn't work, restart your computer"
echo "3. The app will automatically try port 8082 if 8081 is busy" 
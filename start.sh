#!/bin/bash

#
# Quick start script for cFS Ground System Web
#

echo "================================"
echo "cFS Ground System Web - Startup"
echo "================================"
echo ""

# Check if Python 3 is available
if ! command -v python3 &> /dev/null; then
    echo "Error: Python 3 is not installed"
    exit 1
fi

# Check if pip is available
if ! command -v pip3 &> /dev/null; then
    echo "Error: pip3 is not installed"
    exit 1
fi

# Check if requirements are installed
echo "Checking dependencies..."
python3 -c "import flask" 2>/dev/null
if [ $? -ne 0 ]; then
    echo "Installing dependencies..."
    pip3 install -r requirements.txt
    if [ $? -ne 0 ]; then
        echo "Error: Failed to install dependencies"
        exit 1
    fi
fi

echo "Dependencies OK"
echo ""
echo "Starting cFS Ground System Web..."
echo "Access the application at: http://localhost:5000"
echo ""
echo "Press Ctrl+C to stop"
echo ""

# Start the application
python3 app.py

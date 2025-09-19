#!/bin/bash

# MCPCLI Installation Script
# This script installs mcpcli globally so you can use it from anywhere in your terminal

set -e  # Exit on any error

echo "🚀 Installing MCPCLI..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js is not installed. Please install Node.js first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ Error: npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js and npm found"

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )"

# Change to the mcpcli directory
cd "$SCRIPT_DIR"

echo "📦 Installing dependencies..."
npm install

echo "🔨 Building project..."
npm run build

echo "🔗 Linking globally..."
npm link

echo ""
echo "✅ MCPCLI installation complete!"
echo ""
echo "🎉 You can now use 'mcpcli' from anywhere in your terminal!"
echo ""
echo "📖 Try these commands:"
echo "   mcpcli --help"
echo "   mcpcli status"
echo "   mcpcli list"
echo ""
echo "📚 For more information, see the README.md file"
echo ""
echo "🔧 To uninstall later, run: npm unlink -g mcpcli"
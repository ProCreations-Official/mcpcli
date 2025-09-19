#!/bin/bash

# MCPCLI Uninstallation Script
# This script removes mcpcli from your system

set -e  # Exit on any error

echo "🗑️ Uninstalling MCPCLI..."

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ Error: npm is not installed."
    exit 1
fi

# Unlink the global package
echo "🔗 Removing global link..."
npm unlink -g mcpcli 2>/dev/null || echo "⚠️ mcpcli was not globally linked"

echo ""
echo "✅ MCPCLI uninstallation complete!"
echo ""
echo "🗂️ Note: This only removes the global command."
echo "   The source files in this directory are preserved."
echo "   To reinstall, run: ./install.sh"
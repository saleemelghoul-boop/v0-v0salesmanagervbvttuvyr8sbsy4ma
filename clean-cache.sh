#!/bin/bash

# Clean webpack cache to resolve ENOENT errors
echo "Cleaning webpack cache..."
rm -rf .next/cache/webpack 2>/dev/null || true

# Optional: clean entire .next build directory if needed
# rm -rf .next

# Reinstall and rebuild
echo "Rebuilding Next.js application..."
npm run build

echo "Cache cleanup and rebuild complete!"

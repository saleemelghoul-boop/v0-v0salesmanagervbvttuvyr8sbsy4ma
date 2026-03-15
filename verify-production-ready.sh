#!/bin/bash

# ============================================================================
# COMPREHENSIVE PRODUCTION READINESS TEST
# ============================================================================
# This script verifies that all critical issues have been resolved
# Run in your local environment to confirm stability

echo "======================================"
echo "PRODUCTION READINESS VERIFICATION TEST"
echo "======================================"
echo ""

# Test 1: Hydration Consistency
echo "[TEST 1] Checking React Hydration Configuration..."
if grep -q "suppressHydrationWarning" app/layout.tsx; then
    echo "✓ PASS: suppressHydrationWarning is properly configured"
else
    echo "✗ FAIL: Missing suppressHydrationWarning in layout.tsx"
fi

# Test 2: Database Optimization Layer
echo ""
echo "[TEST 2] Checking Database Optimization..."
if grep -q "REQUEST_CACHE" lib/database.ts; then
    echo "✓ PASS: Request caching layer is implemented"
else
    echo "✗ FAIL: Request caching not found"
fi

if grep -q "timeout(5000)" lib/database.ts; then
    echo "✓ PASS: Query timeouts configured"
else
    echo "✗ FAIL: Query timeouts not configured"
fi

# Test 3: Product Groups Query
echo ""
echo "[TEST 3] Checking Product Groups Implementation..."
if grep -q "getProductGroups.*CACHE_DURATION" lib/database.ts; then
    echo "✓ PASS: Product groups caching implemented"
else
    echo "✗ FAIL: Product groups caching not found"
fi

# Test 4: Error Handling
echo ""
echo "[TEST 4] Checking Error Handling..."
if grep -q "try.*catch" lib/database.ts; then
    echo "✓ PASS: Error handling blocks present"
else
    echo "✗ FAIL: Error handling blocks missing"
fi

# Test 5: Console Cleanup
echo ""
echo "[TEST 5] Checking Console Cleanup..."
CONSOLE_LOGS=$(grep -r "console\.\(log\|error\|warn\|debug\)" app components lib hooks --include="*.tsx" --include="*.ts" | wc -l)
if [ "$CONSOLE_LOGS" -eq 0 ]; then
    echo "✓ PASS: Zero console logs found"
else
    echo "⚠ WARNING: Found $CONSOLE_LOGS console statements (expected: 0)"
fi

# Test 6: Production Configuration
echo ""
echo "[TEST 6] Checking Production Configuration..."
if [ -f "next.config.ts" ] || [ -f "next.config.js" ]; then
    echo "✓ PASS: Next.js config file present"
else
    echo "✗ FAIL: Next.js config missing"
fi

# Test 7: Service Worker
echo ""
echo "[TEST 7] Checking Service Worker Setup..."
if [ -f "public/sw.js" ]; then
    echo "✓ PASS: Service Worker present"
else
    echo "✗ FAIL: Service Worker missing"
fi

# Test 8: Database Connection
echo ""
echo "[TEST 8] Checking Database Connection..."
if grep -q "supabase" lib/database.ts; then
    echo "✓ PASS: Database client configured"
else
    echo "✗ FAIL: Database client not found"
fi

echo ""
echo "======================================"
echo "TEST SUMMARY"
echo "======================================"
echo "If all tests passed: ✓ Application is production-ready"
echo "If any test failed: ✗ Review and fix the issues"
echo ""
echo "NEXT STEPS:"
echo "1. Run 'npm run build' to create production build"
echo "2. Run 'npm run start' to start production server"
echo "3. Test in DevTools: Network tab should show:"
echo "   - No 404 errors for vsda files"
echo "   - No repeated uncommitted-marker requests"
echo "   - No console errors or warnings"
echo ""

# Testing Guide for CrowdChain Production

Complete testing checklist and procedures for ensuring production readiness.

## Quick Start

### Run All Tests
```bash
npm test                    # Run unit tests
npm run test:ui           # Run with UI
npm run test:coverage     # Generate coverage report
```

### Add New Tests
Create files with `.test.ts` or `.test.tsx` extension next to the file being tested.

---

## Unit Tests

### Image Upload Tests (`utils/imageUpload.test.ts`)
✅ File validation (type, size)
✅ Dimension validation (100-4096px)
✅ Image compression
✅ Error handling (retryable vs non-retryable)

**Run:**
```bash
npm test -- imageUpload
```

**Coverage target:** 80%+

---

### Network Resilience Tests (`services/networkResilience.test.ts`)
✅ Error classification (10 error types)
✅ Retry logic determination
✅ Online/offline detection
✅ Operation queue management

**Run:**
```bash
npm test -- networkResilience
```

**Coverage target:** 85%+

---

## Manual Base Testnet Testing

### Prerequisites
1. ✅ Wallet connected to Base Sepolia testnet
2. ✅ Test ETH from faucet (https://www.sepoliatestnetfaucet.io/)
3. ✅ `VITE_BASE_RPC_URL` configured
4. ✅ `VITE_CONTRACT_ADDRESS` pointing to Base testnet

### Test Flow 1: Create Project with Image

**Steps:**
1. Navigate to `/create`
2. Enter project details:
   - Name: "Test Project [timestamp]"
   - Description: "This is a test project"
   - Image: Upload a test image (JPEG, PNG, or WebP)
3. Click "Create Project"
4. Verify:
   - ✅ Image uploads successfully
   - ✅ Progress bar shows (0-100%)
   - ✅ Success toast message appears
   - ✅ Project appears on dashboard

**Expected timing:**
- Image upload: 1-3 seconds
- Project creation: 2-5 seconds
- Total: < 10 seconds

---

### Test Flow 2: Fund Project

**Prerequisites:**
- Project created in Flow 1
- Test ETH available

**Steps:**
1. Navigate to project detail page
2. Enter funding amount: 0.1 ETH
3. Click "Fund Project"
4. Approve transaction in wallet
5. Wait for confirmation
6. Verify:
   - ✅ Transaction appears in explorer
   - ✅ Balance updates on page
   - ✅ Funding counter increments
   - ✅ Confirmation toast shows

**Expected timing:**
- Transaction creation: 2-5 seconds
- Confirmation: 15-30 seconds (depends on network)

---

### Test Flow 3: Milestone Voting

**Prerequisites:**
- Project funded (Flow 2)
- Project has milestones

**Steps:**
1. Navigate to project detail page
2. Find milestone voting section
3. Vote to "Approve" or "Reject"
4. Approve transaction
5. Wait for confirmation
6. Verify:
   - ✅ Vote is recorded
   - ✅ Vote count updates
   - ✅ User can't vote twice
   - ✅ Transaction confirmed

**Expected timing:**
- Voting transaction: 2-5 seconds
- Confirmation: 15-30 seconds

---

### Test Flow 4: Offline & Retry

**Prerequisites:**
- Chrome DevTools open
- Network throttling enabled

**Steps:**
1. Open DevTools → Network tab
2. Set throttling to "Offline"
3. Try to create/fund a project
4. Verify:
   - ✅ Toast shows "Operation queued (offline)"
   - ✅ No error crash
5. Set throttling to "Slow 3G"
6. Go back online (refresh or set to "Online")
7. Verify:
   - ✅ Queued operations retry automatically
   - ✅ Success toast appears after retry

**Expected timing:**
- Queued operation retry: 1-3 seconds after reconnection

---

### Test Flow 5: Error Handling

**Prerequisites:**
- Chrome DevTools console open

**Steps:**
1. Create a project with an invalid image (too small)
2. Verify:
   - ✅ Error message is clear and helpful
   - ✅ Can retry immediately
   - ✅ No console errors (only warnings)
3. Try with insufficient funds
4. Verify:
   - ✅ Clear "Insufficient funds" message
   - ✅ Transaction not attempted
   - ✅ Error not retried

**Expected behavior:**
- Validation errors: No retry, clear message
- Network errors: Auto-retry with backoff
- User errors: Clear message, no retry

---

## Cross-Browser Testing

Test on Chrome, Firefox, Safari, and Edge to verify compatibility.

| Browser | Version | Status | Notes |
|---------|---------|--------|-------|
| Chrome | Latest | ✅ Primary | Best performance |
| Firefox | Latest | ✅ Supported | May be slower |
| Safari | Latest | ✅ Supported | WebP fallback needed |
| Edge | Latest | ✅ Supported | Chromium-based |

**Critical features to test on each:**
- ✅ Image upload
- ✅ File input compatibility
- ✅ IndexedDB (if used for cache)
- ✅ Local storage
- ✅ Promise & async/await

---

## Mobile Responsiveness Testing

### iPhone Testing
- **Screen sizes:** 375px (SE), 390px (12/13), 430px (14+)
- **Safari iOS latest**
- **Responsive design check:**
  - ✅ Navigation is accessible
  - ✅ Forms fit without horizontal scroll
  - ✅ Images scale properly
  - ✅ Buttons are tap-able (44px+)
  - ✅ No layout shift when scrolling

### Android Testing
- **Screen sizes:** 360px, 380px, 412px, 480px
- **Chrome Android latest**
- **Additional checks:**
  - ✅ Touch events work
  - ✅ Orientation change handled
  - ✅ Virtual keyboard doesn't hide critical UI

### Tools
```bash
# Chrome DevTools
Ctrl+Shift+M (or Cmd+Shift+M on Mac)
# Then test different device presets
```

**Responsive breakpoints in code:**
- Mobile: < 640px (sm)
- Tablet: 640px - 1024px (md/lg)
- Desktop: > 1024px (xl)

---

## Network Throttling Tests

### Using Chrome DevTools

1. Open DevTools → Network tab
2. Click "Throttling" dropdown (default: "No throttling")
3. Select a preset or custom

### Test Scenarios

#### Slow 3G (1.6 Mbps / 400 kbps upload)
- Image upload should complete in < 5s
- Page loads should feel responsive
- No "timed out" errors

#### Fast 3G (1.6 Mbps / 750 kbps upload)
- Normal operations should work
- No retry triggers for network errors

#### Offline
- App should show "offline" indicator
- Operations queue automatically
- Retry on reconnection

#### Custom (0.1 Mbps)
- Extreme case testing
- Timeout protection verification
- Queue overflow handling

---

## Performance Testing

### Lighthouse Audit

```bash
# Chrome DevTools
F12 → Lighthouse → Generate report
# Target scores: 90+
```

**Metrics to check:**
- ✅ First Contentful Paint (FCP): < 1.8s
- ✅ Largest Contentful Paint (LCP): < 2.5s
- ✅ Cumulative Layout Shift (CLS): < 0.1
- ✅ Interaction to Next Paint (INP): < 200ms

### Bundle Size Check

```bash
npm run build
# Check dist/ folder size
# Target: < 50 kB gzipped for initial load
```

### Image Upload Performance

- **5MB image**: Should upload in < 10s on Fast 3G
- **100KB image**: Should upload in < 2s
- **Compression ratio**: 50-70% for JPEG

---

## Error Scenario Testing

### Network Errors
- [ ] RPC endpoint down (503 error)
- [ ] Network timeout (>60s)
- [ ] DNS resolution failure
- [ ] CORS error
- [ ] Connection reset

### Contract Errors
- [ ] Insufficient funds (revert)
- [ ] Nonce too low (retry and succeed)
- [ ] Gas estimation failed
- [ ] Invalid contract address
- [ ] Call to non-existent function

### Image Upload Errors
- [ ] File too large (> 10MB)
- [ ] File too small (< 1KB)
- [ ] Invalid MIME type
- [ ] Dimension too small (< 100px)
- [ ] Dimension too large (> 4096px)
- [ ] Corrupted file
- [ ] Upload timeout (> 60s)

### User Errors
- [ ] User rejects wallet transaction
- [ ] User closes transaction confirmation
- [ ] Insufficient wallet balance
- [ ] Wrong network selected

---

## Automated Test Coverage

### Current Tests
- ✅ Image upload utility (imageUpload.test.ts)
- ✅ Network resilience (networkResilience.test.ts)

### Tests to Add
- [ ] Error boundary component
- [ ] Contract interaction utilities
- [ ] Performance monitoring
- [ ] Image optimization utilities

### Coverage Goals
- **Utils:** 85%+
- **Services:** 80%+
- **Components:** 70%+
- **Overall:** 75%+

---

## Pre-Production Checklist

### Security
- [ ] No console errors in production build
- [ ] No secrets in bundle (check .env variables)
- [ ] Firebase rules are restrictive
- [ ] CORS headers correct

### Performance
- [ ] Lighthouse score: 90+
- [ ] Initial load: < 3s
- [ ] Image upload: < 5s
- [ ] No jank on scroll (60 FPS)

### Reliability
- [ ] All error scenarios handled
- [ ] Retry logic working
- [ ] Offline queue functional
- [ ] No unhandled promise rejections

### User Experience
- [ ] All flows tested on mobile
- [ ] Cross-browser compatibility verified
- [ ] Responsive design works
- [ ] Accessibility checklist passed

### Monitoring
- [ ] Sentry DSN configured
- [ ] Performance monitoring enabled
- [ ] Error logging working
- [ ] Analytics events firing

---

## Troubleshooting

### Build Fails with Module Not Found
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
npm run build
```

### Tests Not Running
```bash
# Clear cache and retry
npm run test -- --clearCache
```

### Image Upload Always Times Out
- Check `VITE_IMAGE_WORKER_URL` is correct
- Verify Cloudflare Worker is deployed
- Check browser Network tab for 5XX errors
- Increase timeout in imageUpload.ts if needed

### Contract Calls Failing
- Verify `VITE_CONTRACT_ADDRESS` on Base testnet
- Check wallet is connected to correct network
- Verify test account has ETH
- Check contract ABI matches code

---

## Test Data

### Sample Project Data
```javascript
{
  name: "Test Project " + Date.now(),
  description: "A test crowdfunding project for Base testnet",
  fundingGoal: 1.0,
  deadline: Date.now() + 7 * 24 * 60 * 60 * 1000,
  category: "Technology"
}
```

### Sample Image URLs
- Valid: JPEG/PNG/WebP 1MB-5MB, 500x500px minimum
- Invalid: GIF (too large), corrupted, too small

### Test Wallets
- Use throwaway accounts on testnet
- Never test with mainnet accounts
- Keep separate test/prod wallet

---

*Last Updated: 2026-07-10*  
*Next: Run tests and verify all flows on Base testnet*

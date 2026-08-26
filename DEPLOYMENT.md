# CrowdChain Deployment & Setup Guide

## Quick Start

### Prerequisites
- Node.js 18+ LTS
- npm 9+
- Git

### Local Development

1. **Clone and Install**
   ```bash
   git clone <repo-url>
   cd crowdchainai
   npm install
   ```

2. **Setup Environment Variables**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your API keys and configuration
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```
   Opens on `http://localhost:3002`

4. **Build for Production**
   ```bash
   npm run build
   npm run preview:prod
   ```

---

## Environment Configuration

### Required Variables

#### AI & Gemini
- `VITE_GEMINI_API_KEY` - Google Gemini API key (get from https://aistudio.google.com/app/apikeys)

#### Firebase
Get these from Firebase Console → Project Settings → Your apps:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`

#### Blockchain (Base Testnet)
- `VITE_CONTRACT_ADDRESS` - Deployed smart contract address
- `VITE_BASE_RPC_URL` - Base RPC endpoint (free from Alchemy, Infura, or QuickNode)
- `VITE_BASE_CHAIN_ID` - 84532 for Base testnet

#### Image Processing
- `VITE_IMAGE_WORKER_URL` - Cloudflare Workers endpoint
- `AWS_ACCESS_KEY_ID` - For Cloudflare Worker (backend only)
- `AWS_SECRET_ACCESS_KEY` - For Cloudflare Worker (backend only)
- `AWS_S3_BUCKET` - AWS S3 bucket name

### Optional Variables

- `VITE_APP_URL` - Application base URL (default: http://localhost:3002)
- `VITE_SENTRY_DSN` - Error tracking (optional)
- `VITE_GA_ID` - Google Analytics (optional)
- `VITE_ENABLE_AI_GENERATION` - Enable/disable AI features (default: true)
- `VITE_ENABLE_PASSKEY_AUTH` - Enable passkey authentication (default: true)
- `VITE_ENABLE_KYC` - Enable KYC checks (default: false)
- `VITE_DEBUG` - Enable debug logging (default: false)
- `VITE_ENABLE_ERUDA` - Mobile dev console (default: false)

---

## Build & Deployment

### Production Build

```bash
npm run build
```

Outputs to `dist/` directory:
- `dist/index.html` - Main HTML file
- `dist/assets/` - Bundled JavaScript and CSS
- Gzipped bundle size: ~420KB

### Performance Metrics

After build, check:
```bash
npm run build:analyze
ls -lah dist/
```

Target metrics:
- **React vendor chunk**: <100KB gzipped
- **Web3 chunk**: <150KB gzipped
- **Main bundle**: <400KB gzipped

### Deployment Options

#### Option 1: Vercel (Recommended)

1. Connect repository to Vercel
2. Add environment variables in Vercel dashboard
3. Set build command: `npm run build`
4. Set publish directory: `dist`
5. Deploy on push to main branch

#### Option 2: Netlify

1. Connect repository to Netlify
2. Add environment variables
3. Set build command: `npm run build`
4. Set publish directory: `dist`
5. Configure redirects in `netlify.toml`

#### Option 3: Self-Hosted / Render

1. Build locally: `npm run build`
2. Deploy `dist/` folder to hosting
3. Configure web server to redirect SPA routes to `index.html`

#### Option 4: Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "preview"]
```

---

## Security Checklist

### Pre-Deployment

- [ ] All API keys are in `.env.local` (NOT in code)
- [ ] `.env.local` is in `.gitignore`
- [ ] Firebase security rules are restrictive (deny by default)
- [ ] Smart contract addresses are correct for Base testnet
- [ ] RPC endpoints are from trusted providers
- [ ] No hardcoded credentials in any source files
- [ ] Type-check passes: `npm run type-check`
- [ ] Build completes without warnings

### Firebase Security Rules

Firestore (default restrictive):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

Storage (restrict to authenticated users):
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### Smart Contract Security

- [ ] Contract is verified on Block Explorer
- [ ] Only immutable constants in smart contract
- [ ] No private keys or secrets in ABI
- [ ] Access control checks in place
- [ ] Reentrancy guards implemented

---

## CI/CD Pipeline

### GitHub Actions

Automated on every push and PR:
1. ✅ Dependency installation
2. ✅ TypeScript type checking
3. ✅ Production build
4. ✅ Build artifacts verification

View workflows: `.github/workflows/build.yml`

---

## Troubleshooting

### Build Fails

1. Clear node_modules and cache:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

2. Check Node version:
   ```bash
   node --version  # Should be 18+
   npm --version   # Should be 9+
   ```

3. Check environment variables are set correctly in `.env.local`

### Dev Server Issues

1. Port 3002 already in use:
   ```bash
   npm run dev -- --port 3003
   ```

2. Cache issues:
   ```bash
   npm run dev -- --force
   ```

### Type Errors

```bash
npm run type-check
```

Fix any TypeScript errors before building.

### Firebase Connection Issues

- Verify API keys in `.env.local`
- Check Firebase project is active
- Ensure security rules allow authenticated access
- Test connection in Firebase Console

### Blockchain/Contract Issues

- Verify contract address is on Base testnet
- Check RPC endpoint is working: `curl $VITE_BASE_RPC_URL`
- Ensure contract is deployed and verified
- Test with ethers.js: `ethers.getContract(address, abi)`

---

## Monitoring & Analytics

### Error Tracking

Set up Sentry for production:
1. Create Sentry account at sentry.io
2. Create project for JavaScript
3. Add `VITE_SENTRY_DSN` to environment variables
4. Errors automatically captured in production

### Performance Monitoring

1. Use Lighthouse in Chrome DevTools
2. Target scores: 90+ on Performance
3. Monitor Core Web Vitals
4. Check bundle size trends

### User Analytics

1. Add Google Analytics: `VITE_GA_ID`
2. Track key events: project creation, funding, voting
3. Monitor user funnels and drop-off points

---

## Maintenance

### Regular Tasks

- **Weekly**: Review error logs, monitor performance metrics
- **Monthly**: Update dependencies (`npm update`), audit security (`npm audit`)
- **Quarterly**: Review and optimize database indexes, clean up old data

### Updating Dependencies

```bash
npm update                    # Update to latest versions
npm audit fix                 # Fix security vulnerabilities
npm run type-check           # Ensure types still pass
npm run build                # Test build still works
```

---

## Rollback Procedure

If deployment fails in production:

1. Check GitHub Actions logs for error details
2. Identify the failing commit
3. Revert to last stable commit:
   ```bash
   git revert <bad-commit-hash>
   git push main
   ```
4. Redeploy from stable version
5. Fix issues locally and test thoroughly before redeploying

---

## Support & Resources

- **Firebase Docs**: https://firebase.google.com/docs
- **Vite Docs**: https://vitejs.dev
- **React Docs**: https://react.dev
- **Ethers.js Docs**: https://docs.ethers.org
- **Base Network**: https://base.org
- **Smart Contract**: See `smart-contract/` directory

---

*Last Updated: 2026-07-10*

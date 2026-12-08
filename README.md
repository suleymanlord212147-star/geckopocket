# GeckoPocket — Solana Mobile Token Safety, MWA Wallet & DEX Radar

Built for the **CoinGecko Long Tail Hackathon (Seeker Mobile Apps with CoinGecko Data)**.

## Why Mobile-First?
- **Mobile Wallet Adapter (MWA) Sign-In & Attestation:** Connects natively to Solana Mobile wallets (tested with Solana Mobile **Fake Wallet** and Phantom/Solflare) via `@wallet-ui/react-native-web3js`, enabling one-tap wallet authorization and cryptographic message signing (`signMessage`).
- **Haptic Token Safety Scanner:** Tactile `expo-haptics` feedback on safety checks (Success vibration for safe tokens `70+`, Warning/Error vibration for risky tokens), inspecting `0–100` Safety Score, Mint/Freeze authorities, live price, and DEX liquidity.
- **MWA-Verified Wallet Health:** Automatically scans the connected mobile wallet's verified USD balance and isolates unpriced airdrop/spam tokens.
- **Live Trending DEX Pools:** Pull-to-refresh mobile feed of Solana DEX pools with Organic Flow Scores and 1h Buy Pressure.
- **Zero-Secret Client Architecture:** No CoinGecko API key is bundled in the APK. All CoinGecko Analyst API & GeckoTerminal requests are proxied securely through our Vercel backend (`solguard-five.vercel.app/api/*` & `solpulse-beta.vercel.app/api/*`).

## Download Installable APK
Download `geckopocket-v1.0.0.apk` from the **GitHub Releases** tab (`v1.0.0`).

*Powered by CoinGecko API & GeckoTerminal.*

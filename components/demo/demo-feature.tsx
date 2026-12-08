import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import * as Haptics from 'expo-haptics'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { PublicKey } from '@solana/web3.js'
import { DemoFeatureSignMessage } from './demo-feature-sign-message'

// Secure backend proxy endpoints (CoinGecko API key stays server-side, never bundled in APK)
const TOKEN_API_BASE = 'https://solguard-five.vercel.app/api/token'
const WALLET_API_BASE = 'https://solguard-five.vercel.app/api/wallet'
const POOLS_API_BASE = 'https://solpulse-beta.vercel.app/api/pools?mode=trending'

const PRESETS = [
  { symbol: 'SOL', mint: 'So11111111111111111111111111111111111111112' },
  { symbol: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { symbol: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { symbol: 'WIF', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
]

interface TokenData {
  mint: string
  onchain?: {
    mintAuthority: string | null
    freezeAuthority: string | null
  }
  market?: {
    name: string
    symbol: string
    priceUsd: number | null
    priceChange24h: number | null
    reserveUsd: number | null
    volume24hUsd: number | null
  } | null
  safety?: {
    score: number
    riskLevel: string
    verdictTitle: string
  }
}

interface PoolItem {
  poolAddress: string
  poolName: string
  dex: string
  priceUsd: number
  priceChange24h: number
  reserveUsd: number
  intelligence: {
    organicScore: number
    buyPressure1hPct: number
  }
}

function fmtUsd(val?: number | null): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—'
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`
  if (val >= 1e3) return `$${(val / 1e3).toFixed(1)}K`
  if (val >= 1) return `$${val.toFixed(2)}`
  return `$${val.toFixed(6)}`
}

export function DemoFeature() {
  const { account } = useMobileWallet()
  const [mintInput, setMintInput] = useState(PRESETS[0].mint)
  const [tokenData, setTokenData] = useState<TokenData | null>(null)
  const [pools, setPools] = useState<PoolItem[]>([])
  const [walletUsd, setWalletUsd] = useState<number | null>(null)
  const [spamCount, setSpamCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const checkToken = useCallback(async (targetMint: string, triggerHaptic = true) => {
    const clean = targetMint.trim()
    if (!clean) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${TOKEN_API_BASE}?mint=${encodeURIComponent(clean)}`)
      const json = (await res.json()) as TokenData & { error?: string }
      if (!res.ok) {
        setError(json.error || 'Token lookup failed')
        if (triggerHaptic) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
        }
      } else {
        setTokenData(json)
        if (triggerHaptic) {
          void Haptics.notificationAsync(
            (json.safety?.score ?? 0) >= 70
              ? Haptics.NotificationFeedbackType.Success
              : Haptics.NotificationFeedbackType.Warning,
          )
        }
      }
    } catch {
      setError('Network error while checking token')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadMarketPulse = useCallback(async () => {
    try {
      const res = await fetch(POOLS_API_BASE)
      if (res.ok) {
        const json = (await res.json()) as { pools?: PoolItem[] }
        if (Array.isArray(json.pools)) {
          setPools(json.pools.slice(0, 6))
        }
      }
    } catch {
      // Keep prior pools
    }
  }, [])

  const loadWalletHealth = useCallback(async () => {
    if (!account?.address) return
    try {
      const addr = account.address.toString()
      const res = await fetch(`${WALLET_API_BASE}?address=${encodeURIComponent(addr)}`)
      if (res.ok) {
        const json = (await res.json()) as {
          totalUsdValue?: number
          spamOrUnpricedCount?: number
        }
        if (typeof json.totalUsdValue === 'number') setWalletUsd(json.totalUsdValue)
        if (typeof json.spamOrUnpricedCount === 'number') setSpamCount(json.spamOrUnpricedCount)
      }
    } catch {
      // Optional wallet enrichment
    }
  }, [account?.address])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    await Promise.all([checkToken(mintInput, false), loadMarketPulse(), loadWalletHealth()])
    setRefreshing(false)
  }, [checkToken, loadMarketPulse, loadWalletHealth, mintInput])

  useEffect(() => {
    void checkToken(PRESETS[0].mint, false)
    void loadMarketPulse()
    void loadWalletHealth()
  }, [checkToken, loadMarketPulse, loadWalletHealth])

  const score = tokenData?.safety?.score ?? 0
  const scoreColor = score >= 75 ? '#34d399' : score >= 50 ? '#fbbf24' : '#fb7185'

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#34d399" />}
    >
      {/* Header */}
      <View style={styles.headerCard}>
        <Text style={styles.badge}>SEEKER MOBILE · MWA + COINGECKO</Text>
        <Text style={styles.title}>GeckoPocket Radar</Text>
        <Text style={styles.subtitle}>
          Pocket Solana token safety scanner, haptic risk alerts, and MWA-verified wallet health.
        </Text>
      </View>

      {/* Connected Wallet Health Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Connected MWA Wallet</Text>
        {account?.address ? (
          <>
            <Text style={styles.monoText} numberOfLines={1} ellipsizeMode="middle">
              {account.address.toString()}
            </Text>
            <View style={styles.rowBetween}>
              <Text style={styles.statText}>
                Verified Value: <Text style={styles.accentGreen}>{fmtUsd(walletUsd)}</Text>
              </Text>
              <Text style={styles.statText}>
                Unpriced/Spam: <Text style={styles.accentAmber}>{spamCount ?? '—'}</Text>
              </Text>
            </View>
          </>
        ) : (
          <Text style={styles.mutedText}>Connect via Mobile Wallet Adapter to verify wallet health.</Text>
        )}
      </View>

      {/* Token Safety Scanner */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Haptic Token Safety Scanner</Text>
        <View style={styles.presetRow}>
          {PRESETS.map((p) => (
            <Pressable
              key={p.symbol}
              onPress={() => {
                setMintInput(p.mint)
                void checkToken(p.mint, true)
              }}
              style={[styles.presetBtn, mintInput === p.mint && styles.presetBtnActive]}
            >
              <Text style={[styles.presetText, mintInput === p.mint && styles.presetTextActive]}>{p.symbol}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.inputRow}>
          <TextInput
            value={mintInput}
            onChangeText={setMintInput}
            placeholder="Paste Solana mint..."
            placeholderTextColor="#64748b"
            style={styles.input}
          />
          <Pressable onPress={() => void checkToken(mintInput, true)} style={styles.scanBtn}>
            <Text style={styles.scanBtnText}>{loading ? '...' : 'Scan'}</Text>
          </Pressable>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {tokenData && (
          <View style={styles.resultBox}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.tokenName}>
                  {tokenData.market?.name || 'Solana Token'} ({tokenData.market?.symbol || 'SPL'})
                </Text>
                <Text style={styles.mutedText}>{tokenData.safety?.verdictTitle || 'Checked'}</Text>
              </View>
              <View style={[styles.scoreBadge, { borderColor: scoreColor }]}>
                <Text style={[styles.scoreNum, { color: scoreColor }]}>{score}</Text>
                <Text style={styles.scoreLabel}>/100</Text>
              </View>
            </View>

            <View style={styles.metricsGrid}>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>Price</Text>
                <Text style={styles.metricVal}>{fmtUsd(tokenData.market?.priceUsd)}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>DEX Liq</Text>
                <Text style={styles.metricVal}>{fmtUsd(tokenData.market?.reserveUsd)}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>Mint Auth</Text>
                <Text style={styles.metricVal}>{tokenData.onchain?.mintAuthority ? 'Active' : 'Revoked'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>Freeze Auth</Text>
                <Text style={styles.metricVal}>{tokenData.onchain?.freezeAuthority ? 'Active' : 'Disabled'}</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* MWA Sign Safety Attestation */}
      {account?.address && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>MWA Sign & Verify Attestation</Text>
          <DemoFeatureSignMessage address={account.address as PublicKey} />
        </View>
      )}

      {/* Live Trending Solana Pools */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Live Trending DEX Pools</Text>
          {loading && <ActivityIndicator size="small" color="#34d399" />}
        </View>
        {pools.map((pool) => (
          <View key={pool.poolAddress} style={styles.poolRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.poolName}>{pool.poolName}</Text>
              <Text style={styles.mutedText}>
                {pool.dex} · Liq {fmtUsd(pool.reserveUsd)} · 1h Buys {pool.intelligence.buyPressure1hPct.toFixed(0)}%
              </Text>
            </View>
            <View style={styles.organicPill}>
              <Text style={styles.organicText}>{pool.intelligence.organicScore}</Text>
            </View>
          </View>
        ))}
        <Text style={styles.attribution}>Powered by CoinGecko API & GeckoTerminal</Text>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#070b14' },
  content: { padding: 14, gap: 12, paddingBottom: 32 },
  headerCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  badge: { color: '#34d399', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#ffffff', fontSize: 22, fontWeight: '800', marginTop: 4 },
  subtitle: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 8,
  },
  sectionTitle: { color: '#e2e8f0', fontSize: 14, fontWeight: '700' },
  monoText: { color: '#38bdf8', fontSize: 12, fontFamily: 'monospace' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statText: { color: '#cbd5e1', fontSize: 12 },
  accentGreen: { color: '#34d399', fontWeight: '700' },
  accentAmber: { color: '#fbbf24', fontWeight: '700' },
  mutedText: { color: '#94a3b8', fontSize: 11 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
  },
  presetBtnActive: { backgroundColor: '#10b981', borderColor: '#34d399' },
  presetText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  presetTextActive: { color: '#022c22' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#ffffff',
    fontSize: 12,
  },
  scanBtn: {
    backgroundColor: '#10b981',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  scanBtnText: { color: '#022c22', fontWeight: '700', fontSize: 12 },
  errorText: { color: '#fb7185', fontSize: 12 },
  resultBox: {
    backgroundColor: '#020617',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 10,
  },
  tokenName: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  scoreBadge: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
  },
  scoreNum: { fontSize: 16, fontWeight: '800' },
  scoreLabel: { color: '#64748b', fontSize: 9 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricCell: {
    width: '48%',
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  metricLabel: { color: '#64748b', fontSize: 10 },
  metricVal: { color: '#ffffff', fontSize: 13, fontWeight: '700', marginTop: 2 },
  poolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  poolName: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  organicPill: {
    backgroundColor: 'rgba(16,185,129,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.4)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  organicText: { color: '#34d399', fontSize: 12, fontWeight: '700' },
  attribution: { color: '#64748b', fontSize: 10, textAlign: 'center', marginTop: 6 },
})

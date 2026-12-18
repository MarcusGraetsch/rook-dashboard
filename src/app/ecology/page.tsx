'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CloudRain, Database, Factory, Globe, Leaf, RefreshCw, Users, Zap } from 'lucide-react'

type MetricKey = 'energy' | 'co2' | 'water' | 'hardware'

interface EcologySource {
  id: string
  name: string
  status: 'not_connected'
  metrics: MetricKey[]
  reason: string
}

interface UsageByModel {
  modelId: string
  sessions: number
  totalTokens: number
}

interface EcologyResponse {
  ecologicalData: null
  unavailableMetrics: MetricKey[]
  sources: {
    ecology: EcologySource[]
    sessionUsage: { name: string; path: string; fetchedAt: string }
  }
  usage: {
    byModel: UsageByModel[]
    sessionCount: number
    totalTokens: number
    fetchedAt: string
  }
}

const cards: Array<{ key: MetricKey; label: string; icon: typeof Zap; color: string }> = [
  { key: 'energy', label: 'Energie', icon: Zap, color: 'text-yellow-500' },
  { key: 'co2', label: 'CO₂', icon: Globe, color: 'text-green-500' },
  { key: 'water', label: 'Wasser', icon: CloudRain, color: 'text-blue-500' },
  { key: 'hardware', label: 'Hardware', icon: Factory, color: 'text-gray-400' },
]

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString('de-DE')
}

export default function EcologyPage() {
  const [data, setData] = useState<EcologyResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null)

  useEffect(() => {
    async function fetchEcology() {
      try {
        const response = await fetch('/api/ecology')
        if (!response.ok) throw new Error('Ecology API unavailable')
        setData(await response.json())
        setError(false)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
        setLastRefresh(new Date())
      }
    }

    fetchEcology()
    const interval = setInterval(fetchEcology, 60000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return <div className="flex items-center justify-center h-64"><p className="text-gray-400">Laden...</p></div>
  }

  if (error || !data) {
    return <div className="bg-red-900/50 border border-red-500 p-4 rounded-lg text-red-300">Ökologische Datenquelle nicht erreichbar.</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2"><Leaf className="w-8 h-8 text-green-500" />Ökologischer Impact</h2>
        {lastRefresh && <span className="text-xs text-gray-500"><RefreshCw className="w-3 h-3 inline mr-1" />API-Abfrage: {lastRefresh.toLocaleTimeString('de-DE')}</span>}
      </div>

      <div className="bg-amber-900/30 border border-amber-600/60 p-4 rounded-lg text-amber-200">
        <p className="flex items-start gap-2"><AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" /><span><strong>Keine Messwerte angebunden.</strong> Token, Uptime und öffentliche Forschungsfaktoren werden nicht zu ökologischen Werten hochgerechnet. Jede Kachel benennt deshalb ausdrücklich die fehlende Quelle.</span></p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map(({ key, label, icon: Icon, color }) => (
          <div key={key} className="bg-secondary p-4 rounded-lg border border-gray-700 min-h-32">
            <div className="flex items-center gap-3 mb-4"><Icon className={`w-8 h-8 ${color}`} /><p className="text-sm text-gray-400">{label}</p></div>
            <p className="text-lg font-semibold text-gray-300">Keine Datenquelle angebunden</p>
            <p className="text-xs text-gray-500 mt-2">Stand: nicht verfügbar · Quelle: —</p>
          </div>
        ))}
      </div>

      <section className="bg-secondary p-6 rounded-lg border border-gray-700">
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Database className="w-5 h-5 text-blue-400" />Datenquellen und Status</h3>
        <div className="space-y-3">
          {data.sources.ecology.map((source) => (
            <div key={source.id} className="border border-gray-700 rounded p-3">
              <p className="font-medium text-gray-200">{source.name} <span className="text-amber-400 text-xs ml-2">nicht angebunden</span></p>
              <p className="text-sm text-gray-400 mt-1">{source.reason}</p>
              <p className="text-xs text-gray-500 mt-1">Betroffene Kacheln: {source.metrics.join(', ')}</p>
            </div>
          ))}
          <div className="border border-gray-700 rounded p-3">
            <p className="font-medium text-gray-200 flex items-center gap-2"><Users className="w-4 h-4 text-blue-400" />{data.sources.sessionUsage.name}</p>
            <p className="text-sm text-gray-400 mt-1">Angeschlossen für Session-/Token-Rohdaten, nicht für Umweltfaktoren.</p>
            <p className="text-xs text-gray-500 mt-1">Stand: {formatTimestamp(data.sources.sessionUsage.fetchedAt)} · Pfad: {data.sources.sessionUsage.path}</p>
          </div>
        </div>
      </section>

      <section className="bg-secondary p-6 rounded-lg border border-gray-700">
        <h3 className="text-lg font-bold mb-2">Beobachtete Nutzung (keine Impact-Schätzung)</h3>
        <p className="text-xs text-gray-500 mb-4">Quelle: {data.sources.sessionUsage.name} · Stand: {formatTimestamp(data.usage.fetchedAt)}</p>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-accent/30 p-3 rounded"><p className="text-xs text-gray-400">Sessions</p><p className="text-xl font-mono">{data.usage.sessionCount.toLocaleString('de-DE')}</p></div>
          <div className="bg-accent/30 p-3 rounded"><p className="text-xs text-gray-400">Tokens</p><p className="text-xl font-mono">{data.usage.totalTokens.toLocaleString('de-DE')}</p></div>
        </div>
        {data.usage.byModel.length > 0 && <div className="space-y-2">{data.usage.byModel.map((usage) => <div key={usage.modelId} className="flex justify-between text-sm border-t border-gray-700 pt-2"><span>{usage.modelId}</span><span className="text-gray-400">{usage.sessions} Sessions · {usage.totalTokens.toLocaleString('de-DE')} Tokens</span></div>)}</div>}
        {data.usage.byModel.length === 0 && <p className="text-sm text-gray-400">Keine lokalen Session-Rohdaten gefunden.</p>}
      </section>
    </div>
  )
}

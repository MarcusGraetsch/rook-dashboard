'use client'
// Draft for rook-dashboard: src/app/sarp/page.tsx – SARP overview (read-only)
import { useEffect, useState } from 'react'

type Rec = { id: string; title: string; url: string; source_id: string; published_at: string | null; relevance_score: number }
type Snap = {
  generated_at: string
  health: { status: 'ok' | 'warn' | 'alert'; reasons: string[] }
  paused: { reason: string; since: string } | null
  ops_14d: { ok: number; failed: number; success_rate: number | null }
  totals: { records: number; claims: number }
  by_stream: { stream: string; n: number; reviewed: number }[]
  jobs: { id: string; state: string; next_run_at: string; last_error: string | null }[]
  recent_runs: { started_at: string; status: string; new: number | null; errors: number | null }[]
  top_pending: Record<string, Rec[]>
}

const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined)
const color = { ok: 'text-green-400', warn: 'text-yellow-400', alert: 'text-red-400' }
const streamName: Record<string, string> = { A: 'Agents', B: 'Infra', C: 'Gesellschaft & Arbeit' }

export default function SarpPage() {
  const [snap, setSnap] = useState<Snap | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    fetch('/api/sarp').then((r) => r.json()).then((j) => (j.status === 'ok' ? setSnap(j.data) : setErr(j.message)))
      .catch((e) => setErr(String(e)))
  }, [])
  if (err) return <div className="p-6 text-red-400">{err}</div>
  if (!snap) return <div className="p-6 text-gray-400">Lade SARP …</div>
  const rate = snap.ops_14d.success_rate == null ? '–' : `${(snap.ops_14d.success_rate * 100).toFixed(1)} %`
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Sovereign AI Research Platform</h1>
      <p className="text-sm text-gray-400">Stand {snap.generated_at} · Inhalte aus externen Quellen, ungeprüft</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Tile label="Gesundheit" value={snap.health.status.toUpperCase()} cls={color[snap.health.status]} />
        <Tile label="Erfolgsquote 14 T" value={rate} />
        <Tile label="Datensätze" value={snap.totals.records.toLocaleString('de-DE')} />
        <Tile label="Zeitplan" value={snap.paused ? `pausiert: ${snap.paused.reason}` : 'aktiv'} />
      </div>
      {snap.health.reasons.length > 0 && <ul className="text-sm list-disc pl-6">{snap.health.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      <section>
        <h2 className="text-lg font-semibold mb-2">Streams</h2>
        <table className="text-sm w-full"><tbody>{snap.by_stream.map((s) => (
          <tr key={s.stream}><td>{streamName[s.stream] ?? s.stream}</td><td>{s.n}</td><td>{s.reviewed} geprüft</td></tr>))}</tbody></table>
      </section>
      {Object.entries(snap.top_pending).map(([s, recs]) => (
        <section key={s}>
          <h2 className="text-lg font-semibold mb-2">Zu prüfen – {streamName[s] ?? s}</h2>
          <ul className="space-y-1 text-sm">{recs.map((r) => (
            <li key={r.id}>
              <a href={safeUrl(r.url)} target="_blank" rel="noopener noreferrer" className="underline">{r.title}</a>
              <span className="text-gray-500"> · {r.source_id} · {r.published_at?.slice(0, 10) ?? 'o. D.'} · {r.id}</span>
            </li>))}</ul>
        </section>))}
      <section>
        <h2 className="text-lg font-semibold mb-2">Jobs</h2>
        <table className="text-sm w-full"><tbody>{snap.jobs.map((j) => (
          <tr key={j.id}><td>{j.id}</td><td>{j.state}</td><td>{j.next_run_at?.slice(0, 16)}</td><td className="text-gray-500">{j.last_error ?? ''}</td></tr>))}</tbody></table>
      </section>
    </div>
  )
}

function Tile({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return <div className="bg-secondary rounded p-4"><div className="text-xs text-gray-400">{label}</div><div className={`text-xl font-bold ${cls}`}>{value}</div></div>
}

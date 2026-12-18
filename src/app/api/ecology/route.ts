import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { ECOLOGY_SOURCES, SESSION_USAGE_SOURCE } from '@/lib/ecology'

const AGENTS_DIR = process.env.AGENTS_DIR || '/root/.openclaw/agents'

export const dynamic = 'force-dynamic'

interface SessionUsage {
  modelId: string
  sessions: number
  totalTokens: number
}

function getLocalSessions(): { usages: SessionUsage[]; fetchedAt: string } {
  const byModel = new Map<string, SessionUsage>()
  const fetchedAt = new Date().toISOString()

  try {
    const agentDirs = fs.readdirSync(AGENTS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())

    for (const agentDir of agentDirs) {
      const sessionsFile = path.join(AGENTS_DIR, agentDir.name, 'sessions', 'sessions.json')
      if (!fs.existsSync(sessionsFile)) continue

      try {
        const data = JSON.parse(fs.readFileSync(sessionsFile, 'utf-8'))
        for (const session of Object.values(data) as Array<Record<string, unknown>>) {
          if (!session.sessionId || !session.model) continue
          const modelId = String(session.model)
          const usage = byModel.get(modelId) || { modelId, sessions: 0, totalTokens: 0 }
          usage.sessions += 1
          usage.totalTokens += Number(session.totalTokens || 0)
          byModel.set(modelId, usage)
        }
      } catch {
        // One malformed agent file must not hide data from other agents.
      }
    }
  } catch (error) {
    console.error('Error reading agent sessions:', error)
  }

  return { usages: Array.from(byModel.values()), fetchedAt }
}

/**
 * GET /api/ecology
 *
 * Deliberately does not turn token counts, uptime, or generic research factors
 * into ecological values. No installation-specific telemetry adapter is
 * connected yet, so the UI can state that fact instead of showing zeroes.
 */
export async function GET() {
  const { usages, fetchedAt } = getLocalSessions()
  const sessionCount = usages.reduce((total, usage) => total + usage.sessions, 0)
  const totalTokens = usages.reduce((total, usage) => total + usage.totalTokens, 0)

  return NextResponse.json({
    ecologicalData: null,
    unavailableMetrics: ['energy', 'co2', 'water', 'hardware'],
    sources: {
      ecology: ECOLOGY_SOURCES,
      sessionUsage: {
        ...SESSION_USAGE_SOURCE,
        fetchedAt,
      },
    },
    usage: {
      byModel: usages,
      sessionCount,
      totalTokens,
      fetchedAt,
    },
  })
}

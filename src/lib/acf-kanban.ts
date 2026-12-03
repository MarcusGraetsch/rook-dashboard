type ReviewCandidate = {
  id: string
  title: string
  claim: string
  hint: string
}

type AcfReview = {
  candidate_id: string
  decision: string
  rationale: string
  reviewer: string
  reviewed_at: string
  answers: Record<string, string | string[]>
}

const BOARD_NAME = 'Architecture & Capability Foundry'
const BASE_URL = `http://127.0.0.1:${process.env.ROOK_DASHBOARD_PORT || '3001'}`

function parseLabels(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== 'string') return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

async function jsonRequest(path: string, init?: RequestInit): Promise<any> {
  const response = await fetch(`${BASE_URL}${path}`, { ...init, cache: 'no-store' })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || `Kanban request failed (${response.status})`)
  return payload
}

async function ensureAcfBoard(): Promise<{ id: string; name: string }> {
  const boards = await jsonRequest('/api/kanban/boards')
  const existing = Array.isArray(boards) ? boards.find((board) => board.name === BOARD_NAME) : null
  if (existing) return existing
  return jsonRequest('/api/kanban/boards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: BOARD_NAME,
      description: 'Umsetzung positiv bewerteter Research-Kandidaten aus der Architecture & Capability Foundry.',
    }),
  })
}

export async function createDevelopmentTaskForReview(candidate: ReviewCandidate, review: AcfReview) {
  if (!candidate.id.startsWith('candidate-') || review.decision !== 'reviewed') {
    return { status: 'not-applicable' as const }
  }

  const marker = `acf-candidate:${candidate.id}`
  const tasks = await jsonRequest('/api/kanban/tasks')
  const existing = Array.isArray(tasks)
    ? tasks.find((task) => !task.archived_at && parseLabels(task.labels).includes(marker))
    : null
  if (existing) return { status: 'existing' as const, task_id: existing.id, title: existing.title }

  const board = await ensureAcfBoard()
  const sourceUrl = candidate.hint.replace(/^Quelle:\s*/i, '').trim()
  const implementationPlan = [
    'Ziel: Prüfen, ob und wie aus dem Research-Treffer ein nutzbarer, nachvollziehbarer Capability-Baustein für ACF/Rook wird.',
    `Originalquelle: ${sourceUrl}`,
    'Vorgehen: Quelle lesen und die konkrete Methode, Eingaben, Ausgaben und Voraussetzungen dokumentieren.',
    'Danach: entscheiden, ob eine kleine lokale Variante in diesem Repository sinnvoll ist oder ob der Treffer nur als Referenz dokumentiert wird.',
    'Erst anschließend: minimalen Prototyp mit Tests bauen; kein Produktionsdeployment und keine automatische Freigabe.',
  ].join('\n')
  const task = await jsonRequest('/api/kanban/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      target_board_id: board.id,
      title: `Prüfen und planen: ${candidate.title}`,
      description: `${candidate.claim}\n\n${implementationPlan}\n\nReview-Antworten:\n${JSON.stringify(review.answers, null, 2)}`,
      intake_brief: `Positiv bewertet von ${review.reviewer} am ${review.reviewed_at}. Die Aufgabe beginnt mit Quellenprüfung und Umsetzungsplanung; noch kein Produktionsbau.`,
      refinement_source: 'acf-review',
      refinement_summary: 'Research-Kandidat mit Originalquelle, Review-Antworten, Umsetzungsplan und Abnahmekriterien konkretisiert.',
      refined_at: review.reviewed_at,
      priority: 'medium',
      labels: ['acf', 'research', marker, 'needs-implementation'],
      project_id: 'rook-workspace',
      related_repo: 'MarcusGraetsch/architecture-capability-foundry',
      handoff_notes: review.rationale || 'Nicht blind implementieren: zuerst Originalquelle prüfen, Ziel und technische Grenzen dokumentieren, dann kleinen Testprototyp vorschlagen.',
      checklist: [
        { title: `Originalquelle lesen und Kernaussagen dokumentieren: ${sourceUrl}`, completed: false },
        { title: 'Konkreten Nutzen, Eingaben, Ausgaben und Voraussetzungen für ACF/Rook beschreiben', completed: false },
        { title: 'Entscheiden: lokale Variante bauen oder nur als Referenz dokumentieren', completed: false },
        { title: 'Kleinen Prototyp mit Tests implementieren, falls die Entscheidung positiv ausfällt', completed: false },
        { title: 'Tests, Evidence, Grenzen und nächste Entscheidung dokumentieren', completed: false },
      ],
      skip_github_sync: true,
    }),
  })
  return { status: 'created' as const, task_id: task.id, title: task.title, board: board.name }
}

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
  const task = await jsonRequest('/api/kanban/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      target_board_id: board.id,
      title: `Umsetzen: ${candidate.title}`,
      description: `${candidate.claim}\n\n${candidate.hint}`,
      intake_brief: `Positiv bewertet von ${review.reviewer} am ${review.reviewed_at}. Review-Entscheidung: reviewed.`,
      priority: 'medium',
      labels: ['acf', 'research', marker, 'needs-implementation'],
      project_id: 'rook-workspace',
      related_repo: 'MarcusGraetsch/architecture-capability-foundry',
      handoff_notes: review.rationale || 'Research-Kandidat wurde positiv bewertet und braucht jetzt eine konkrete Umsetzungsplanung.',
      checklist: [
        { title: 'Anforderungen und Nutzen aus dem Review zusammenfassen', completed: false },
        { title: 'Technische Umsetzung und Zielumgebung festlegen', completed: false },
        { title: 'Kleine testbare Variante implementieren', completed: false },
        { title: 'Tests und Evidence dokumentieren', completed: false },
      ],
      skip_github_sync: true,
    }),
  })
  return { status: 'created' as const, task_id: task.id, title: task.title, board: board.name }
}

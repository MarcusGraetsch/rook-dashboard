import fs from 'node:fs/promises'
import path from 'node:path'

export type ReviewDecision = 'reviewed' | 'extracted' | 'needs-evidence' | 'merge' | 'reject'

export type AcfReview = {
  candidate_id: string
  decision: ReviewDecision
  answers: Record<string, string | string[]>
  rationale: string
  reviewer: string
  follow_up: string
  reviewed_at: string
  source: 'rook-dashboard/acf-review'
}

export type ReviewQuestion = {
  id: string
  label: string
  type: 'radio' | 'select' | 'multi' | 'dropdown' | 'multi_select' | 'textarea'
  options?: readonly (string | { value: string; label: string })[]
  other?: boolean
  required?: boolean
}

export type AcfReviewCandidate = {
  id: string
  title: string
  hint: string
  claim: string
  questions: readonly ReviewQuestion[]
}

export const acfReviewCandidates = [
  {
    id: 'pat-template-input-review-gate',
    title: 'Vorlage mit Prüfung vor dem Start',
    hint: 'Hier geht es darum, Eingaben vor dem Start verständlich zu prüfen.',
    claim: 'Eine Vorlage sammelt Eingaben und zeigt sie vor dem Start zur Prüfung an.',
    questions: [
      { id: 'reuse', label: 'Würdest du dieses Vorgehen bei vielen verschiedenen Projekten wiederverwenden?', type: 'radio', options: ['Ja', 'Nur bei bestimmten Projekten', 'Nein'] },
      { id: 'scope', label: 'Was ist es deiner Meinung nach?', type: 'select', options: ['Ein eigenes, wiederverwendbares Muster', 'Ein Teil eines größeren Freigabeprozesses', 'Das kann ich noch nicht entscheiden'] },
      { id: 'inputs', label: 'Welche Eingaben sollten vor der Freigabe geprüft werden?', type: 'multi', options: ['Pflichtfelder und Format', 'Sicherheit und Berechtigungen', 'Kosten und Ressourcen', 'Technische Machbarkeit'], other: true },
    ],
  },
  {
    id: 'pat-task-execution-recovery',
    title: 'Nachvollziehbare Aufgaben mit Abbruch und Fortsetzung',
    hint: 'Hier geht es darum, ob unterbrochene Arbeiten sichtbar und sicher fortsetzbar sein müssen.',
    claim: 'Laufende Aufgaben sollen sichtbar, stoppbar und später fortsetzbar sein. Logs und Fehlermeldungen bleiben erhalten.',
    questions: [
      { id: 'visibility', label: 'Ist es wichtig, dass man eine laufende Arbeit sehen, stoppen und später fortsetzen kann?', type: 'radio', options: ['Ja, besonders bei komplexen Jobs', 'Manchmal', 'Nein'] },
      { id: 'restart-data', label: 'Was sollte für einen Neustart gespeichert werden?', type: 'multi', options: ['Logs', 'Fehlermeldungen', 'Aktueller Bearbeitungsstand', 'Eingaben und Einstellungen'], other: true },
      { id: 'evidence', label: 'Reicht die Quelle für eine allgemeine Regel?', type: 'select', options: ['Ja, die Quelle reicht', 'Nein, wir brauchen weitere Belege', 'Noch nicht sicher'] },
    ],
  },
  {
    id: 'pat-directed-subgraph-architecture',
    title: 'Darstellungsregel für gerichtete Architekturdiagramme',
    hint: 'Wichtig: Ein Diagramm zeigt nicht automatisch, wie ein System in Wirklichkeit läuft.',
    claim: 'Knoten, Pfeile und Gruppen helfen bei der Darstellung. Sie beweisen aber keine echte Laufzeitarchitektur.',
    questions: [
      { id: 'source-scope', label: 'Was beschreibt die Quelle?', type: 'radio', options: ['Eine echte Architektur', 'Nur eine Art, Diagramme zu zeichnen', 'Beides'] },
      { id: 'runtime-claim', label: 'Dürfen wir aus Pfeilen und Gruppen etwas über den echten Betrieb ableiten?', type: 'radio', options: ['Ja', 'Nein', 'Nur mit zusätzlichen Belegen'] },
      { id: 'classification', label: 'Wie soll der Eintrag gespeichert werden?', type: 'select', options: ['Als Darstellungsregel', 'Als echtes Architektur-Pattern', 'Noch nicht entscheiden'] },
    ],
  },
] as const

export const acfReviewCandidatesWithQuestions = acfReviewCandidates as readonly AcfReviewCandidate[]

const reviewFile = process.env.ACF_REVIEW_FILE || path.join(process.cwd(), 'data', 'acf-reviews-v1.json')
const researchQueueFile = process.env.ACF_RESEARCH_QUEUE_FILE || path.join(process.cwd(), 'data', 'acf-research-review-queue-v1.json')

type ResearchQueue = {
  schema_version?: number
  queue_type?: string
  items?: Array<{
    candidate_id: string
    title: string
    description?: string
    source_url: string
    source_id?: string
    suggested_kinds?: string[]
    verification_status?: string
    questions?: ReviewQuestion[]
    status?: string
  }>
}

function normalizeQuestion(question: ReviewQuestion): ReviewQuestion {
  const type = question.type === 'dropdown' ? 'select' : question.type === 'multi_select' ? 'multi' : question.type
  const options = question.options?.map((option) => typeof option === 'string' ? option : option.label)
  return { ...question, type, options }
}

async function readResearchQueueCandidates(): Promise<AcfReviewCandidate[]> {
  try {
    const raw = await fs.readFile(researchQueueFile, 'utf8')
    const queue = JSON.parse(raw) as ResearchQueue
    if (queue.schema_version !== 1 || queue.queue_type !== 'research-review' || !Array.isArray(queue.items)) return []
    return queue.items.filter((item) => item.status !== 'discarded').map((item) => ({
      id: item.candidate_id,
      title: item.title,
      hint: `Quelle: ${item.source_url}`,
      claim: item.description || 'Dieser Research-Treffer wurde aus einer Quelle extrahiert und braucht eine fachliche Prüfung.',
      questions: (item.questions || []).map(normalizeQuestion),
    }))
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export async function getAcfReviewCandidates() {
  return [...acfReviewCandidatesWithQuestions, ...(await readResearchQueueCandidates())]
}

async function readReviews(): Promise<AcfReview[]> {
  try {
    const raw = await fs.readFile(reviewFile, 'utf8')
    const parsed = JSON.parse(raw) as { schema_version?: number; reviews?: AcfReview[] }
    return Array.isArray(parsed.reviews) ? parsed.reviews : []
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export async function getAcfReviews(): Promise<AcfReview[]> {
  return readReviews()
}

export async function saveAcfReview(review: Omit<AcfReview, 'reviewed_at' | 'source'>): Promise<AcfReview> {
  const reviews = await readReviews()
  const saved: AcfReview = {
    ...review,
    reviewed_at: new Date().toISOString(),
    source: 'rook-dashboard/acf-review',
  }
  const next = reviews.filter((item) => !(item.candidate_id === saved.candidate_id && item.reviewer === saved.reviewer))
  next.push(saved)
  await fs.mkdir(path.dirname(reviewFile), { recursive: true })
  const tempFile = `${reviewFile}.${process.pid}.tmp`
  await fs.writeFile(tempFile, JSON.stringify({ schema_version: 1, reviews: next }, null, 2) + '\n', { mode: 0o640 })
  await fs.rename(tempFile, reviewFile)
  return saved
}

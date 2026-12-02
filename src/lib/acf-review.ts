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
  type: 'radio' | 'select' | 'multi'
  options: readonly string[]
  other?: boolean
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

export const acfReviewCandidatesWithQuestions = acfReviewCandidates as readonly (Omit<typeof acfReviewCandidates[number], 'questions'> & { questions: readonly ReviewQuestion[] })[]

const reviewFile = path.join(process.cwd(), 'data', 'acf-reviews-v1.json')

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

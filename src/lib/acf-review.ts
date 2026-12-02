import fs from 'node:fs/promises'
import path from 'node:path'

export type ReviewDecision = 'reviewed' | 'extracted' | 'needs-evidence' | 'merge' | 'reject'

export type AcfReview = {
  candidate_id: string
  decision: ReviewDecision
  rationale: string
  reviewer: string
  follow_up: string
  reviewed_at: string
  source: 'rook-dashboard/acf-review'
}

export const acfReviewCandidates = [
  {
    id: 'pat-template-input-review-gate',
    title: 'Vorlage mit Prüfung vor dem Start',
    hint: 'Hier geht es darum, Eingaben vor dem Start verständlich zu prüfen.',
    claim: 'Eine Vorlage sammelt Eingaben und zeigt sie vor dem Start zur Prüfung an.',
    questions: [
      'Würdest du dieses Vorgehen bei vielen verschiedenen Projekten wiederverwenden?',
      'Ist das ein eigenes Muster oder nur ein Teil unseres allgemeinen Freigabeprozesses?',
      'Welche Eingaben sollten geprüft werden, bevor ein Mensch die Freigabe erteilt?',
    ],
  },
  {
    id: 'pat-task-execution-recovery',
    title: 'Nachvollziehbare Aufgaben mit Abbruch und Fortsetzung',
    hint: 'Hier geht es darum, ob unterbrochene Arbeiten sichtbar und sicher fortsetzbar sein müssen.',
    claim: 'Laufende Aufgaben sollen sichtbar, stoppbar und später fortsetzbar sein. Logs und Fehlermeldungen bleiben erhalten.',
    questions: [
      'Ist es wichtig, dass man eine laufende Arbeit sehen, stoppen und später fortsetzen kann?',
      'Welche Informationen müssen gespeichert werden, damit ein Neustart nicht blind wieder von vorn beginnt?',
      'Reicht die Quelle für eine allgemeine Regel, oder brauchen wir weitere Belege?',
    ],
  },
  {
    id: 'pat-directed-subgraph-architecture',
    title: 'Darstellungsregel für gerichtete Architekturdiagramme',
    hint: 'Wichtig: Ein Diagramm zeigt nicht automatisch, wie ein System in Wirklichkeit läuft.',
    claim: 'Knoten, Pfeile und Gruppen helfen bei der Darstellung. Sie beweisen aber keine echte Laufzeitarchitektur.',
    questions: [
      'Beschreibt die Quelle eine echte Architektur oder nur eine Art, Diagramme zu zeichnen?',
      'Dürfen wir aus den Pfeilen und Gruppen etwas über den echten Betrieb ableiten? (Hier: nein.)',
      'Soll das als Darstellungsregel statt als echtes Architektur-Pattern gespeichert werden?',
    ],
  },
] as const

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

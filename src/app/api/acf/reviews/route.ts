import { NextRequest, NextResponse } from 'next/server'
import {
  acfReviewCandidates,
  getAcfReviewCandidates,
  getAcfReviews,
  saveAcfReview,
  type ReviewDecision,
} from '@/lib/acf-review'
import { createDevelopmentTaskForReview } from '@/lib/acf-kanban'

export const dynamic = 'force-dynamic'

const decisions = new Set<ReviewDecision>(['reviewed', 'extracted', 'needs-evidence', 'merge', 'reject'])

export async function GET() {
  try {
    return NextResponse.json({ schema_version: 1, candidates: await getAcfReviewCandidates(), reviews: await getAcfReviews() })
  } catch (error: any) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const candidateId = String(body?.candidate_id || '').trim()
    const decision = String(body?.decision || '').trim() as ReviewDecision
    const answers = body?.answers && typeof body.answers === 'object' ? body.answers as Record<string, string | string[]> : {}
    const rationale = String(body?.rationale || '').trim()
    const reviewer = String(body?.reviewer || '').trim()
    const followUp = String(body?.follow_up || '').trim()

    if (!(await getAcfReviewCandidates()).some((candidate) => candidate.id === candidateId)) {
      return NextResponse.json({ status: 'error', message: 'Unbekannter Kandidat' }, { status: 400 })
    }
    if (!decisions.has(decision)) {
      return NextResponse.json({ status: 'error', message: 'Ungültige Entscheidung' }, { status: 400 })
    }
    if (Object.keys(answers).length === 0 && !rationale) {
      return NextResponse.json({ status: 'error', message: 'Bitte mindestens eine Frage beantworten.' }, { status: 400 })
    }
    if (/keine ahnung|entscheide du|weiß ich nicht/i.test(rationale)) {
      return NextResponse.json({ status: 'error', message: 'Bitte eine eigene Begründung eintragen oder das Feld leer lassen.' }, { status: 400 })
    }
    if (!reviewer) {
      return NextResponse.json({ status: 'error', message: 'Name des Reviewers fehlt' }, { status: 400 })
    }

    const review = await saveAcfReview({
      candidate_id: candidateId,
      decision,
      answers,
      rationale,
      reviewer,
      follow_up: followUp,
    })
    let developmentTask: unknown = { status: 'not-applicable' }
    if (candidateId.startsWith('candidate-') && decision === 'reviewed') {
      const candidate = (await getAcfReviewCandidates()).find((item) => item.id === candidateId)
      if (candidate) {
        try {
          developmentTask = await createDevelopmentTaskForReview(candidate, review)
        } catch (error: any) {
          developmentTask = { status: 'error', message: error.message }
        }
      }
    }
    return NextResponse.json({ status: 'ok', review, development_task: developmentTask })
  } catch (error: any) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 })
  }
}

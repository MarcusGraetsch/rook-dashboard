import { NextRequest, NextResponse } from 'next/server'
import {
  acfReviewCandidates,
  getAcfReviews,
  saveAcfReview,
  type ReviewDecision,
} from '@/lib/acf-review'

export const dynamic = 'force-dynamic'

const decisions = new Set<ReviewDecision>(['reviewed', 'extracted', 'needs-evidence', 'merge', 'reject'])

export async function GET() {
  try {
    return NextResponse.json({ schema_version: 1, candidates: acfReviewCandidates, reviews: await getAcfReviews() })
  } catch (error: any) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const candidateId = String(body?.candidate_id || '').trim()
    const decision = String(body?.decision || '').trim() as ReviewDecision
    const rationale = String(body?.rationale || '').trim()
    const reviewer = String(body?.reviewer || '').trim()
    const followUp = String(body?.follow_up || '').trim()

    if (!acfReviewCandidates.some((candidate) => candidate.id === candidateId)) {
      return NextResponse.json({ status: 'error', message: 'Unbekannter Kandidat' }, { status: 400 })
    }
    if (!decisions.has(decision)) {
      return NextResponse.json({ status: 'error', message: 'Ungültige Entscheidung' }, { status: 400 })
    }
    if (rationale.length < 10 || /keine ahnung|entscheide du|weiß ich nicht/i.test(rationale)) {
      return NextResponse.json({ status: 'error', message: 'Bitte eine eigene kurze Begründung eintragen.' }, { status: 400 })
    }
    if (!reviewer) {
      return NextResponse.json({ status: 'error', message: 'Name des Reviewers fehlt' }, { status: 400 })
    }

    const review = await saveAcfReview({
      candidate_id: candidateId,
      decision,
      rationale,
      reviewer,
      follow_up: followUp,
    })
    return NextResponse.json({ status: 'ok', review })
  } catch (error: any) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 })
  }
}

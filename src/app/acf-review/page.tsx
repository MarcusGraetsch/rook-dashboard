'use client'

import { useEffect, useMemo, useState } from 'react'

type Candidate = {
  id: string
  title: string
  hint: string
  claim: string
  questions: readonly Question[]
}

type Question = {
  id: string
  label: string
  type: 'radio' | 'select' | 'multi' | 'dropdown' | 'multi_select' | 'textarea'
  options?: readonly (string | { value: string; label: string })[]
  other?: boolean
  required?: boolean
}

type Review = {
  candidate_id: string
  decision: string
  rationale: string
  reviewer: string
  follow_up: string
  reviewed_at: string
  answers: Record<string, string | string[]>
}

const decisionLabels: Record<string, string> = {
  reviewed: 'fachlich bestätigen',
  extracted: 'vorerst offen lassen',
  'needs-evidence': 'weitere Belege suchen',
  merge: 'mit einem anderen Eintrag zusammenlegen',
  reject: 'nicht als eigenes Pattern weiterführen',
}

export default function AcfReviewPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [reviewer, setReviewer] = useState('Marcus')
  const [decision, setDecision] = useState('reviewed')
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({})
  const [rationale, setRationale] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [status, setStatus] = useState('Lade Review-Daten …')

  const selected = useMemo(() => candidates.find((candidate) => candidate.id === selectedId), [candidates, selectedId])
  const existing = reviews.find((review) => review.candidate_id === selectedId && review.reviewer === reviewer)

  useEffect(() => {
    fetch('/api/acf/reviews')
      .then((response) => response.json())
      .then((data) => {
        setCandidates(data.candidates || [])
        setReviews(data.reviews || [])
        if (data.candidates?.[0]) setSelectedId(data.candidates[0].id)
        setStatus('Antworten werden direkt auf dieser VM gespeichert.')
      })
      .catch(() => setStatus('Review-Daten konnten nicht geladen werden.'))
  }, [])

  useEffect(() => {
    const review = reviews.find((item) => item.candidate_id === selectedId && item.reviewer === reviewer)
    setDecision(review?.decision || (selectedId.startsWith('candidate-') ? 'needs-evidence' : 'reviewed'))
    setAnswers(review?.answers || {})
    setRationale(review?.rationale || '')
    setFollowUp(review?.follow_up || '')
  }, [selectedId, reviewer, reviews])

  async function save() {
    setStatus('Speichere …')
    const response = await fetch('/api/acf/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate_id: selectedId, decision, answers, rationale, reviewer, follow_up: followUp }),
    })
    const data = await response.json()
    if (!response.ok) {
      setStatus(data.message || 'Speichern fehlgeschlagen.')
      return
    }
    setReviews((current) => [...current.filter((item) => !(item.candidate_id === selectedId && item.reviewer === reviewer)), data.review])
    setStatus('Gespeichert — direkt auf der VM.')
  }

  function handleAnswerChange(questionId: string, value: string | string[]) {
    setAnswers((current) => ({ ...current, [questionId]: value }))
    if (questionId === 'review_result' && typeof value === 'string') {
      const decision = ({
        keep: 'reviewed',
        'Als guten Kandidaten behalten': 'reviewed',
        needs_evidence: 'needs-evidence',
        'Mehr Belege suchen': 'needs-evidence',
        discard: 'reject',
        'Nicht weiterverfolgen': 'reject',
      } as Record<string, string>)[value]
      if (decision) setDecision(decision)
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-pink-400">Architecture &amp; Capability Foundry</p>
        <h1 className="mt-2 text-3xl font-bold">Fachliche Reviews</h1>
        <p className="mt-2 max-w-3xl text-gray-300">Hier prüfst du einzelne Ideen in einfachen Worten. Deine Antwort wird auf der VM im Rook-Dashboard gespeichert.</p>
      </div>

      <div className="rounded-lg border border-gray-700 bg-secondary p-4 text-sm text-gray-300">
        <strong className="text-white">Wichtig:</strong> Bitte selbst entscheiden. Eine kurze Antwort in deinen eigenen Worten reicht; technische Fachsprache ist nicht nötig.
      </div>

      <div className="rounded-lg border border-gray-700 bg-secondary p-4 lg:hidden">
        <label className="block text-sm font-semibold" htmlFor="mobile-candidate-select">Welchen Eintrag möchtest du prüfen?</label>
        <select id="mobile-candidate-select" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="mt-2 w-full rounded border border-gray-600 bg-primary p-3 text-base">
          {candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{reviews.some((review) => review.candidate_id === candidate.id && review.reviewer === reviewer) ? '✓ ' : ''}{candidate.title}</option>)}
        </select>
        <p className="mt-2 text-sm text-gray-400">{candidates.length} Einträge verfügbar. Die Auswahl bleibt beim Wechsel der Fragen erhalten.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden space-y-2 lg:block">
          {candidates.map((candidate) => {
            const done = reviews.some((review) => review.candidate_id === candidate.id && review.reviewer === reviewer)
            return <button key={candidate.id} onClick={() => setSelectedId(candidate.id)} className={`w-full rounded-lg border p-3 text-left text-sm ${candidate.id === selectedId ? 'border-pink-400 bg-accent' : 'border-gray-700 bg-secondary hover:border-gray-500'}`}><span className="mr-2">{done ? '✓' : '○'}</span>{candidate.title}</button>
          })}
        </aside>

        {selected && <section className="space-y-5 rounded-lg border border-gray-700 bg-secondary p-5">
          <div>
            <h2 className="text-2xl font-semibold">{selected.title}</h2>
            <p className="mt-3 border-l-2 border-pink-400 pl-3 text-gray-300">{selected.hint}</p>
            <p className="mt-4 text-gray-200">{selected.claim}</p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-pink-300">Fragen in Alltagssprache</h3>
            {selected.questions.map((question, index) => <QuestionField key={question.id} question={question} index={index} value={answers[question.id]} onChange={(value) => handleAnswerChange(question.id, value)} />)}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm">Dein Name<input value={reviewer} onChange={(event) => setReviewer(event.target.value)} className="mt-1 w-full rounded border border-gray-600 bg-primary p-2" /></label>
            <label className="text-sm">Deine Entscheidung<select value={decision} onChange={(event) => setDecision(event.target.value)} className="mt-1 w-full rounded border border-gray-600 bg-primary p-2">{Object.entries(decisionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>

          <label className="block text-sm">Deine Begründung <span className="text-gray-400">(optional)</span><textarea value={rationale} onChange={(event) => setRationale(event.target.value)} rows={5} placeholder="Wenn du möchtest: Was denkst du darüber? 1–3 Sätze reichen." className="mt-1 w-full rounded border border-gray-600 bg-primary p-3" /></label>
          <label className="block text-sm">Was soll danach passieren? (optional)<textarea value={followUp} onChange={(event) => setFollowUp(event.target.value)} rows={3} placeholder="Zum Beispiel: verständlicher benennen oder später technisch testen." className="mt-1 w-full rounded border border-gray-600 bg-primary p-3" /></label>
          <div className="flex flex-wrap items-center gap-3"><button onClick={save} className="rounded bg-pink-500 px-4 py-2 font-semibold text-white hover:bg-pink-400">Review auf VM speichern</button><span className="text-sm text-gray-400">{existing ? 'Vorhandene Antwort wird aktualisiert.' : status}</span></div>
        </section>}
      </div>
    </div>
  )
}

function QuestionField({ question, index, value, onChange }: { question: Question; index: number; value: string | string[] | undefined; onChange: (value: string | string[]) => void }) {
  const selected = Array.isArray(value) ? value : value ? [value] : []
  const otherValue = selected.find((item) => item.startsWith('Sonstiges: '))?.slice('Sonstiges: '.length) || ''
  const setOther = (text: string) => onChange([...selected.filter((item) => !item.startsWith('Sonstiges: ')), `Sonstiges: ${text}`])
  const options = question.options || []
  const optionValue = (option: string | { value: string; label: string }) => typeof option === 'string' ? option : option.value
  const optionLabel = (option: string | { value: string; label: string }) => typeof option === 'string' ? option : option.label

  return <fieldset className="rounded border border-gray-700 p-4"><legend className="px-1 text-sm font-medium"><span className="mr-2 text-pink-300">{index + 1}.</span>{question.label}</legend>
    {question.type === 'textarea' && <textarea value={typeof value === 'string' ? value : ''} onChange={(event) => onChange(event.target.value)} rows={4} className="mt-3 w-full rounded border border-gray-600 bg-primary p-3 text-sm" placeholder="Deine Antwort (optional)" />}
    {(question.type === 'radio') && <div className="mt-3 space-y-2">{options.map((option) => <label key={optionValue(option)} className="flex items-center gap-2 text-sm"><input type="radio" name={question.id} checked={value === optionValue(option)} onChange={() => onChange(optionValue(option))} />{optionLabel(option)}</label>)}</div>}
    {(question.type === 'select' || question.type === 'dropdown') && <select value={typeof value === 'string' ? value : ''} onChange={(event) => onChange(event.target.value)} className="mt-3 w-full rounded border border-gray-600 bg-primary p-2 text-sm"><option value="">Bitte auswählen …</option>{options.map((option) => <option key={optionValue(option)} value={optionValue(option)}>{optionLabel(option)}</option>)}</select>}
    {(question.type === 'multi' || question.type === 'multi_select') && <div className="mt-3 space-y-2">{options.map((option) => <label key={optionValue(option)} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(optionValue(option))} onChange={(event) => onChange(event.target.checked ? [...selected, optionValue(option)] : selected.filter((item) => item !== optionValue(option)))} />{optionLabel(option)}</label>)}{question.other && <label className="mt-2 block text-sm">Sonstiges<input value={otherValue} onChange={(event) => setOther(event.target.value)} placeholder="Eigene Antwort (optional)" className="mt-1 w-full rounded border border-gray-600 bg-primary p-2" /></label>}</div>}
  </fieldset>
}

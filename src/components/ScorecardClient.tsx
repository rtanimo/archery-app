'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export type ScoringButton = {
  label: string
  points: number
  is_x: boolean
}

export type ArrowRow = {
  end_number: number
  arrow_index: number
  ring_label: string
  points: number
  is_x: boolean
}

type Props = {
  scorecardId: string
  initialStatus: string
  formatName: string
  endsCount: number
  arrowsPerEnd: number
  maxScore: number
  buttons: ScoringButton[]
  initialArrows: ArrowRow[]
}

export function ScorecardClient({
  scorecardId,
  initialStatus,
  formatName,
  endsCount,
  arrowsPerEnd,
  maxScore,
  buttons,
  initialArrows,
}: Props) {
  const supabase = createClient()
  const router = useRouter()

  const [arrows, setArrows] = useState<ArrowRow[]>(initialArrows)
  const [currentEnd, setCurrentEnd] = useState(() => {
    // Open on the first incomplete end, or the last end if finished
    for (let e = 1; e <= endsCount; e++) {
      const count = initialArrows.filter((a) => a.end_number === e).length
      if (count < arrowsPerEnd) return e
    }
    return endsCount
  })
  const [status, setStatus] = useState(initialStatus)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const endArrows = useMemo(
    () =>
      arrows
        .filter((a) => a.end_number === currentEnd)
        .sort((a, b) => a.arrow_index - b.arrow_index),
    [arrows, currentEnd]
  )

  const totalScore = useMemo(() => arrows.reduce((s, a) => s + a.points, 0), [arrows])
  const xCount = useMemo(() => arrows.filter((a) => a.is_x).length, [arrows])
  const endTotal = useMemo(() => endArrows.reduce((s, a) => s + a.points, 0), [endArrows])
  const isLocked = status === 'verified'

  async function recordArrow(btn: ScoringButton) {
    if (isLocked || endArrows.length >= arrowsPerEnd) return
    const nextIndex = endArrows.length + 1
    const newArrow: ArrowRow = {
      end_number: currentEnd,
      arrow_index: nextIndex,
      ring_label: btn.label,
      points: btn.points,
      is_x: btn.is_x,
    }

    // Optimistic UI update
    setArrows((prev) => [...prev, newArrow])
    setError(null)

    const { error: upsertError } = await supabase.from('arrow_scores').upsert(
      {
        scorecard_id: scorecardId,
        ...newArrow,
        client_updated_at: new Date().toISOString(),
      },
      { onConflict: 'scorecard_id,end_number,arrow_index' }
    )

    if (upsertError) {
      setError(upsertError.message)
      setArrows((prev) =>
        prev.filter(
          (a) => !(a.end_number === currentEnd && a.arrow_index === nextIndex)
        )
      )
    }
  }

  async function undoLastArrow() {
    if (isLocked || endArrows.length === 0) return
    const last = endArrows[endArrows.length - 1]
    setArrows((prev) =>
      prev.filter(
        (a) => !(a.end_number === last.end_number && a.arrow_index === last.arrow_index)
      )
    )

    const { error: delError } = await supabase
      .from('arrow_scores')
      .delete()
      .eq('scorecard_id', scorecardId)
      .eq('end_number', last.end_number)
      .eq('arrow_index', last.arrow_index)

    if (delError) setError(delError.message)
  }

  async function toggleComplete() {
    setSaving(true)
    const nextStatus = status === 'completed' ? 'in_progress' : 'completed'
    const { error: updateError } = await supabase
      .from('scorecards')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', scorecardId)

    if (updateError) {
      setError(updateError.message)
    } else {
      setStatus(nextStatus)
      router.refresh()
    }
    setSaving(false)
  }

  const endLabel = arrowsPerEnd === 1 ? 'Target' : 'End'

  return (
    <main className="mx-auto max-w-xl px-5 py-8">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="text-sm font-medium text-emerald-700 underline">
          ← Dashboard
        </Link>
        <span className="rounded bg-gray-100 px-2.5 py-1 text-xs font-medium capitalize">
          {status.replace('_', ' ')}
        </span>
      </div>

      <h1 className="mt-4 text-xl font-bold">{formatName}</h1>

      {/* Running Totals */}
      <div className="mt-4 grid grid-cols-3 gap-3 border-y py-4 text-center">
        <div>
          <p className="text-xs text-gray-600">Total</p>
          <p className="text-2xl font-bold">
            {totalScore}
            <span className="text-sm font-normal text-gray-500">/{maxScore}</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-600">X / Bonus</p>
          <p className="text-2xl font-bold">{xCount}</p>
        </div>
        <div>
          <p className="text-xs text-gray-600">{endLabel} Subtotal</p>
          <p className="text-2xl font-bold">{endTotal}</p>
        </div>
      </div>

      {/* End / Target Navigator */}
      <div className="mt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setCurrentEnd((e) => Math.max(1, e - 1))}
          disabled={currentEnd === 1}
          className="rounded border px-3 py-1.5 text-sm font-medium disabled:opacity-40"
        >
          Prev
        </button>
        <p className="font-semibold">
          {endLabel} {currentEnd} of {endsCount}
        </p>
        <button
          type="button"
          onClick={() => setCurrentEnd((e) => Math.min(endsCount, e + 1))}
          disabled={currentEnd === endsCount}
          className="rounded border px-3 py-1.5 text-sm font-medium disabled:opacity-40"
        >
          Next
        </button>
      </div>

      {/* Current End Arrow Slots */}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {Array.from({ length: arrowsPerEnd }, (_, i) => {
          const arrow = endArrows[i]
          return (
            <div
              key={i}
              className="flex h-12 w-12 items-center justify-center rounded-lg border-2 text-lg font-bold"
            >
              {arrow ? arrow.ring_label : '·'}
            </div>
          )
        })}
      </div>

      {/* Dynamic Scoring Keypad */}
      <div className="mt-6 grid grid-cols-4 gap-2.5">
        {buttons.map((btn) => (
          <button
            key={btn.label}
            type="button"
            disabled={isLocked || endArrows.length >= arrowsPerEnd}
            onClick={() => recordArrow(btn)}
            className="h-14 rounded-lg border bg-white text-lg font-bold shadow-xs hover:bg-emerald-50 active:scale-95 disabled:opacity-40"
          >
            {btn.label}
          </button>
        ))}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      {/* Controls */}
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={undoLastArrow}
          disabled={isLocked || endArrows.length === 0}
          className="flex-1 rounded border py-2.5 text-sm font-semibold hover:bg-gray-50 disabled:opacity-40"
        >
          Undo Arrow
        </button>
        <button
          type="button"
          onClick={toggleComplete}
          disabled={saving || isLocked}
          className="flex-1 rounded bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
        >
          {status === 'completed' ? 'Reopen Round' : 'Finish Round'}
        </button>
      </div>
    </main>
  )
}
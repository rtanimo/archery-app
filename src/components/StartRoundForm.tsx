'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type FormatOption = {
  id: string
  name: string
  discipline: string
  ends_count: number
  arrows_per_end: number
  max_score: number
}

export function StartRoundForm({
  formats,
  userId,
}: {
  formats: FormatOption[]
  userId: string
}) {
  const router = useRouter()
  const supabase = createClient()
  const [formatId, setFormatId] = useState(formats[0]?.id ?? '')
  const [mode, setMode] = useState<'practice' | 'tournament'>('practice')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleStart(e: React.FormEvent) {
    e.preventDefault()
    if (!formatId) return
    setLoading(true)
    setError(null)

    const { data, error: insertError } = await supabase
      .from('scorecards')
      .insert({
        archer_id: userId,
        format_id: formatId,
        mode,
        location: location.trim() || null,
      })
      .select('id')
      .single()

    if (insertError || !data) {
      setError(insertError?.message ?? 'Could not create scorecard.')
      setLoading(false)
      return
    }

    router.push(`/score/${data.id}`)
  }

  return (
    <form onSubmit={handleStart} className="mt-4 space-y-4 rounded-lg border p-5">
      <div>
        <label className="block text-sm font-medium">Archery Format</label>
        <select
          value={formatId}
          onChange={(e) => setFormatId(e.target.value)}
          className="mt-1 w-full rounded border px-3 py-2"
        >
          {formats.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} ({f.ends_count}×{f.arrows_per_end}, max {f.max_score})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">Round Type</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'practice' | 'tournament')}
            className="mt-1 w-full rounded border px-3 py-2"
          >
            <option value="practice">Practice</option>
            <option value="tournament">Tournament</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Range / Club (optional)</label>
          <input
            type="text"
            placeholder="e.g. Local Indoor Range"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1 w-full rounded border px-3 py-2"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded bg-emerald-700 py-2.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {loading ? 'Starting Round...' : 'Start Scoring'}
      </button>
    </form>
  )
}
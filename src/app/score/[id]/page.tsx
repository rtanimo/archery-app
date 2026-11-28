import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ScorecardClient, type ScoringButton } from '@/components/ScorecardClient'

export default async function ScorePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: scorecard } = await supabase
    .from('scorecards')
    .select('id, status, format_id')
    .eq('id', id)
    .eq('archer_id', user.id)
    .single()

  if (!scorecard) notFound()

  const [{ data: format }, { data: arrows }] = await Promise.all([
    supabase
      .from('round_formats')
      .select('name, ends_count, arrows_per_end, max_score, scoring_buttons')
      .eq('id', scorecard.format_id)
      .single(),
    supabase
      .from('arrow_scores')
      .select('end_number, arrow_index, ring_label, points, is_x')
      .eq('scorecard_id', scorecard.id)
      .order('end_number')
      .order('arrow_index'),
  ])

  if (!format) notFound()

  return (
    <ScorecardClient
      scorecardId={scorecard.id}
      initialStatus={scorecard.status}
      formatName={format.name}
      endsCount={format.ends_count}
      arrowsPerEnd={format.arrows_per_end}
      maxScore={format.max_score}
      buttons={format.scoring_buttons as ScoringButton[]}
      initialArrows={arrows ?? []}
    />
  )
}
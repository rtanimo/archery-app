import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/SignOutButton'
import { StartRoundForm } from '@/components/StartRoundForm'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const [{ data: profile }, { data: formats }, { data: rounds }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase
      .from('round_formats')
      .select('id, name, discipline, ends_count, arrows_per_end, max_score')
      .order('name'),
    supabase
      .from('scorecard_totals')
      .select('*')
      .eq('archer_id', user.id)
      .order('shot_at', { ascending: false })
      .limit(20),
  ])

  const formatById = new Map((formats ?? []).map((f) => [f.id, f]))

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {profile?.display_name || user.email}
          </h1>
          <p className="text-sm text-gray-600">
            {profile?.default_bow_style} · {profile?.age_class}
          </p>
        </div>
        <SignOutButton />
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Start a New Round</h2>
        <StartRoundForm formats={formats ?? []} userId={user.id} />
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Recent Rounds</h2>
        {!rounds || rounds.length === 0 ? (
          <p className="mt-3 text-sm text-gray-600">
            No scorecards yet—pick a format above to log your first round.
          </p>
        ) : (
          <ul className="mt-3 divide-y rounded-lg border">
            {rounds.map((r) => {
              const fmt = formatById.get(r.format_id)
              return (
                <li key={r.scorecard_id}>
                  <Link
                    href={`/score/${r.scorecard_id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
                  >
                    <div>
                      <p className="font-medium">{fmt?.name ?? 'Round'}</p>
                      <p className="text-xs text-gray-600">
                        {new Date(r.shot_at).toLocaleDateString()} · {r.mode} · {r.status}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">
                        {r.total_score}
                        {fmt ? ` / ${fmt.max_score}` : ''}
                      </p>
                      <p className="text-xs text-gray-600">
                        {r.x_count}X · {r.arrows_recorded} arrows
                      </p>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
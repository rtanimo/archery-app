import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const [{ data: profile }, { data: formats }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('round_formats').select('id, name, discipline, max_score').order('name'),
  ])

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold">
        Welcome, {profile?.display_name || user.email}
      </h1>
      <p className="mt-1 text-sm text-gray-600">
        Bow style: {profile?.default_bow_style} · Class: {profile?.age_class}
      </p>

      <h2 className="mt-8 text-lg font-semibold">Available Archery Formats</h2>
      <ul className="mt-3 divide-y border-t border-b">
        {formats?.map((f) => (
          <li key={f.id} className="flex items-center justify-between py-3">
            <span>{f.name}</span>
            <span className="text-sm text-gray-600">Max {f.max_score}</span>
          </li>
        ))}
      </ul>
    </main>
  )
}
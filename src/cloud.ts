import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { CupboardState } from './storage'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const cloudConfigured = Boolean(url && anonKey)

let client: SupabaseClient | null = null

export function getSupabase() {
  if (!cloudConfigured || !url || !anonKey) return null
  if (!client) client = createClient(url, anonKey)
  return client
}

export type SyncStatus = 'offline' | 'loading' | 'saved' | 'saving' | 'error'

export async function fetchCloudState(householdId: string): Promise<CupboardState | null> {
  const supabase = getSupabase()
  if (!supabase) return null

  const { data, error } = await supabase
    .from('cupboard_states')
    .select('payload')
    .eq('id', householdId)
    .maybeSingle()

  if (error) throw error
  if (!data?.payload || typeof data.payload !== 'object') return null
  return data.payload as CupboardState
}

export async function pushCloudState(householdId: string, state: CupboardState) {
  const supabase = getSupabase()
  if (!supabase) return

  const { error } = await supabase.from('cupboard_states').upsert(
    {
      id: householdId,
      payload: state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  )

  if (error) throw error
}

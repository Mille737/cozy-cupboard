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

export type HouseholdSession = {
  id: string
  name: string
  accessToken: string
}

function asSession(value: unknown): HouseholdSession {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected response from the cloud')
  }
  const row = value as Record<string, unknown>
  if (
    typeof row.id !== 'string' ||
    typeof row.name !== 'string' ||
    typeof row.accessToken !== 'string'
  ) {
    throw new Error('Unexpected response from the cloud')
  }
  return { id: row.id, name: row.name, accessToken: row.accessToken }
}

function rpcMessage(error: { message?: string } | null, fallback: string) {
  const raw = error?.message?.trim()
  if (!raw) return fallback
  // Postgres raises often look like: 'Wrong password' or include context.
  const match = raw.match(/^(?:ERROR:\s*)?(.+?)(?:\s+CONTEXT:|$)/i)
  return (match?.[1] ?? raw).replace(/\s+/g, ' ').trim() || fallback
}

export async function createHousehold(
  name: string,
  password: string,
): Promise<HouseholdSession> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Cloud is not configured')

  const { data, error } = await supabase.rpc('create_household', {
    p_name: name,
    p_password: password,
  })
  if (error) throw new Error(rpcMessage(error, 'Could not create household'))
  return asSession(data)
}

export async function joinHousehold(
  name: string,
  password: string,
): Promise<HouseholdSession> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Cloud is not configured')

  const { data, error } = await supabase.rpc('join_household', {
    p_name: name,
    p_password: password,
  })
  if (error) throw new Error(rpcMessage(error, 'Could not join household'))
  return asSession(data)
}

export async function fetchCloudState(
  session: HouseholdSession,
): Promise<CupboardState | null> {
  const supabase = getSupabase()
  if (!supabase) return null

  const { data, error } = await supabase.rpc('fetch_cupboard', {
    p_id: session.id,
    p_token: session.accessToken,
  })
  if (error) throw new Error(rpcMessage(error, 'Could not load cupboard'))
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  if (Object.keys(data as object).length === 0) return null
  return data as CupboardState
}

export async function pushCloudState(session: HouseholdSession, state: CupboardState) {
  const supabase = getSupabase()
  if (!supabase) return

  const { error } = await supabase.rpc('save_cupboard', {
    p_id: session.id,
    p_token: session.accessToken,
    p_payload: state,
  })
  if (error) throw new Error(rpcMessage(error, 'Could not save cupboard'))
}

import { supabase } from './lib/supabaseClient'

export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
)

// Receipt number nikaalo (last receipt se +1)
export async function getNextReceiptNumber(): Promise<number> {
  const { data, error } = await supabase
    .from('payments')
    .select('receiptNo')
    .order('receiptNo', { ascending: false })
    .limit(1)

  if (error || !data || data.length === 0) return 1

  const lastNo = data[0].receiptNo as string
  const match = lastNo.match(/(\d+)$/)
  return match ? parseInt(match[1], 10) + 1 : 1
}

// Receipt number increment (Supabase mein auto hai, isliye kuch nahi karna)
export async function incrementReceiptNumber(_current: number): Promise<void> {
  // kuch nahi karna
}

// Data migration (abhi khaali, baad mein bhar sakte hain)
export async function migrateDataIfEmpty(): Promise<void> {
  // kuch nahi
}

// Error handle
export function handleFirestoreError(error: any, op: string, path: string): void {
  console.error(`Supabase error [${op}] ${path}:`, error)
}

export const OperationType = {
  LIST: 'LIST',
  WRITE: 'WRITE',
  GET: 'GET',
  DELETE: 'DELETE'
} as const

// Connection check
export async function ensureDatabaseConnection(): Promise<void> {
  try {
    const { error } = await supabase.from('students').select('id').limit(1)
    if (error) throw error
  } catch (err) {
    console.error('Supabase connection failed:', err)
    throw err
  }
}

// undefined values hatao (Supabase undefined accept nahi karta)
export function cleanUndefined<T extends Record<string, any>>(obj: T): T {
  const cleaned: any = {}
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value
    }
  }
  return cleaned as T
}

// Receipt number format
export function formatReceiptNumber(seq: number, year: number): string {
  return `RCP-${year}-${String(seq).padStart(4, '0')}`
}
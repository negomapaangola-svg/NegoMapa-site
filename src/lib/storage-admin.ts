import 'server-only'
import { createClient } from '@supabase/supabase-js'

export async function removerObjectosStorageAdmin(items: Array<{ bucket: string; path: string }>): Promise<boolean> {
  const validos = items.filter(item => item.path && !item.path.startsWith('/') && !item.path.includes('..'))
  if (!validos.length) return true
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !secret) {
    console.error('Não foi possível limpar ficheiros de candidatura: falta a chave privada do Storage.')
    return false
  }
  const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } })
  let ok = true
  const buckets = new Map<string, Set<string>>()
  for (const item of validos) {
    const paths = buckets.get(item.bucket) ?? new Set<string>()
    paths.add(item.path)
    buckets.set(item.bucket, paths)
  }
  for (const [bucket, paths] of buckets) {
    const list = [...paths]
    for (let i=0;i<list.length;i+=1000) {
      const { error } = await admin.storage.from(bucket).remove(list.slice(i,i+1000))
      if (error) {
        ok = false
        console.error('Falha ao remover ficheiros da candidatura rejeitada.', { bucket, count: list.length })
      }
    }
  }
  return ok
}

'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

export function OrdersRealtimeRefresh({ empresaId }: { empresaId: string }) {
  const router = useRouter()
  useEffect(() => {
    const supabase = createBrowserSupabaseClient()
    const channel = supabase.channel('pedidos-empresa-' + empresaId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos_produto', filter: 'empresa_id=eq.' + empresaId }, () => router.refresh())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [empresaId, router])
  return null
}

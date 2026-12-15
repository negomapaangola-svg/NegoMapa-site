'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

export function OrderStatusRealtime({ pedidoId }: { pedidoId: string }) {
  const router = useRouter()
  useEffect(() => {
    const supabase = createBrowserSupabaseClient()
    const channel = supabase.channel('pedido-produto-' + pedidoId)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos_produto', filter: 'id=eq.' + pedidoId }, () => router.refresh())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [pedidoId, router])
  return null
}

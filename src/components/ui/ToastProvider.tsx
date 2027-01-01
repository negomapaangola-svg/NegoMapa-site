"use client"

import * as React from 'react'
import { IconeUI } from '@/components/ui/IconeUI'

export type ToastType = 'success' | 'error' | 'info'
type ToastInput = { title: string; description?: string; type?: ToastType; duration?: number }
type ToastItem = ToastInput & { id: number }
type ToastContextValue = { toast: (input: ToastInput) => void; dismiss: (id: number) => void }

const ToastContext = React.createContext<ToastContextValue | null>(null)

function ToastIcon({ type }: { type: ToastType }) {
  if (type === 'success') return <IconeUI name="check" size={18} strokeWidth={2.2} />
  if (type === 'error') return <IconeUI name="alert" size={18} strokeWidth={2.2} />
  return <IconeUI name="info" size={18} strokeWidth={2.2} />
}

function ToastViewport({ items, dismiss }: { items: ToastItem[]; dismiss: (id: number) => void }) {
  return (
    <div className="toast-viewport" role="region" aria-label="Notificações" aria-live="polite" aria-relevant="additions">
      {items.map((item) => (
        <section
          key={item.id}
          className={`toast-card toast-${item.type ?? 'info'}`}
          role={item.type === 'error' ? 'alert' : 'status'}
        >
          <span className="toast-icon"><ToastIcon type={item.type ?? 'info'} /></span>
          <div className="toast-copy">
            <p className="toast-title">{item.title}</p>
            {item.description ? <p className="toast-description">{item.description}</p> : null}
          </div>
          <button
            type="button"
            className="toast-dismiss"
            onClick={() => dismiss(item.id)}
            aria-label="Fechar notificação"
          >
            <IconeUI name="close" size={16} strokeWidth={2} />
          </button>
        </section>
      ))}
    </div>
  )
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([])
  const timers = React.useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const nextId = React.useRef(0)

  const dismiss = React.useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const toast = React.useCallback((input: ToastInput) => {
    const id = ++nextId.current
    const item: ToastItem = { ...input, id, type: input.type ?? 'info' }
    setItems((current) => [...current.slice(-2), item])
    const duration = input.duration ?? 5000
    if (duration > 0) {
      const timer = setTimeout(() => dismiss(id), duration)
      timers.current.set(id, timer)
    }
  }, [dismiss])

  React.useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer))
    timers.current.clear()
  }, [])

  const value = React.useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport items={items} dismiss={dismiss} />
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = React.useContext(ToastContext)
  if (!context) throw new Error('useToast deve ser utilizado dentro de ToastProvider.')
  return context
}

'use client'

import { useRef } from 'react'

export function QuantidadeStockField({ defaultValue = 1 }: { defaultValue?: number }) {
  const inputRef = useRef<HTMLInputElement>(null)
  function actualizar(delta: number) {
    const input = inputRef.current
    if (!input) return
    const actual = Number(input.value) || 0
    input.value = String(Math.max(0, Math.min(999999, actual + delta)))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }
  function validarValor() {
    const input = inputRef.current
    if (!input) return
    const valor = Number(input.value)
    input.value = String(Number.isFinite(valor) ? Math.max(0, Math.min(999999, Math.floor(valor))) : 0)
  }
  return <div className="flex items-center gap-3 rounded-lg border border-card-border bg-white p-2 dark:bg-neutral-800">
    <button type="button" aria-label="Diminuir stock" onClick={() => actualizar(-1)} className="h-11 w-11 rounded-lg bg-neutral-100 text-2xl font-semibold dark:bg-neutral-700">−</button>
    <input ref={inputRef} id="stock" aria-label="Quantidade em stock" name="quantidade_stock" type="number" min="0" max="999999" step="1" defaultValue={defaultValue} onBlur={validarValor} className="min-w-0 flex-1 border-0 bg-transparent text-center text-lg font-semibold"/>
    <button type="button" aria-label="Aumentar stock" onClick={() => actualizar(1)} className="h-11 w-11 rounded-lg bg-neutral-100 text-2xl font-semibold dark:bg-neutral-700">+</button>
  </div>
}

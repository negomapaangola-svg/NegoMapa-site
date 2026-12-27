'use client'

import { useState } from 'react'

export function QuantidadeStockField({ defaultValue = 1 }: { defaultValue?: number }) {
  const [value, setValue] = useState(defaultValue)
  return <div className="flex items-center gap-3 rounded-lg border border-card-border bg-white p-2 dark:bg-neutral-800">
    <button type="button" aria-label="Diminuir stock" disabled={value <= 0} onClick={() => setValue(v => Math.max(0, v - 1))} className="h-11 w-11 rounded-lg bg-neutral-100 text-2xl font-semibold disabled:opacity-40 dark:bg-neutral-700">−</button>
    <input id="stock" aria-label="Quantidade em stock" name="quantidade_stock" type="number" min="0" step="1" value={value} onChange={e => setValue(Math.max(0, Math.min(999999, Number(e.target.value) || 0)))} className="min-w-0 flex-1 border-0 bg-transparent text-center text-lg font-semibold"/>
    <button type="button" aria-label="Aumentar stock" onClick={() => setValue(v => Math.min(999999, v + 1))} className="h-11 w-11 rounded-lg bg-neutral-100 text-2xl font-semibold dark:bg-neutral-700">+</button>
  </div>
}

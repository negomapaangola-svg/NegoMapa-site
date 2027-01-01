'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { MosaicoSelect } from '@/components/ui/MosaicoSelect'

type Option = { value: string; label: string }

type Props = {
  id: string
  label: string
  param: string
  value: string
  options: Option[]
}

export function FiltroSelect({ id, label, param, value, options }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  function handleChange(novoValor: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (novoValor) params.set(param, novoValor)
    else params.delete(param)
    const qs = params.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  return (
    <div className="w-full min-w-0 md:w-[420px]">
      <MosaicoSelect id={id} label={label.replace(/:$/, '')} value={value} onChange={handleChange} options={options} />
    </div>
  )
}

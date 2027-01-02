'use client'

import { useState } from 'react'
import { PROVINCIAS_ANGOLA, municipiosDeProvincia } from '@/lib/listas-selecao'
import { IosSpinner } from '@/components/ui/IosSpinner'

import { MosaicoSelect } from '@/components/ui/MosaicoSelect'
type Props = {
  latitude: number | null
  longitude: number | null
  onCoordinatesChange: (latitude: number | null, longitude: number | null) => void
  provincia?: string
  municipio?: string
  onProvinciaChange?: (value: string) => void
  onMunicipioChange?: (value: string) => void
  modo?: 'cliente' | 'complemento'
  onOptionChange?: (value: 'automatica' | 'manual') => void
}

export function LocalizacaoPicker({
  latitude, longitude, onCoordinatesChange,
  provincia = '', municipio = '', onProvinciaChange, onMunicipioChange,
  modo = 'complemento', onOptionChange,
}: Props) {
  const [opcao, setOpcao] = useState<'automatica' | 'manual'>(
    provincia || municipio ? 'manual' : 'automatica',
  )
  const [pendente, setPendente] = useState(false)
  const [erro, setErro] = useState('')

  const municipiosSugeridos = provincia ? municipiosDeProvincia(provincia) ?? [] : []

  function obterLocalizacao() {
    setErro('')
    if (!('geolocation' in navigator)) {
      setErro('Este navegador não disponibiliza geolocalização.')
      return
    }
    setPendente(true)
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        // Reduz a precisão antes de enviar os dados ao servidor.
        const lat = Math.round(posicao.coords.latitude * 100) / 100
        const lon = Math.round(posicao.coords.longitude * 100) / 100
        onCoordinatesChange(lat, lon)
        setPendente(false)
      },
      (falha) => {
        setErro(falha.code === falha.PERMISSION_DENIED
          ? 'A permissão foi recusada. Pode continuar com a localização manual.'
          : 'Não foi possível obter a localização. Tente novamente.')
        setPendente(false)
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    )
  }

  return (
    <section className="rounded-lg border border-card-border p-4">
      {modo === 'cliente' ? (
        <>
          <div className="mt-3"><MosaicoSelect id="localizacao-opcao" label="Como pretende indicar a localização?" value={opcao} onChange={(v) => { const o = v as 'automatica' | 'manual'; setOpcao(o); onOptionChange?.(o) }} options={[{ value: 'automatica', label: 'Automática (aproximada)' }, { value: 'manual', label: 'Manual' }]} /></div>
          {opcao === 'manual' && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><MosaicoSelect id="localizacao-provincia" label="Província" required value={provincia} onChange={(v) => onProvinciaChange?.(v)} options={PROVINCIAS_ANGOLA} /></div>
              <label className="text-sm font-medium">Município
                <input
                  value={municipio}
                  required
                  maxLength={100}
                  list={municipiosSugeridos.length ? `municipios-${provincia}` : undefined}
                  onChange={(event) => onMunicipioChange?.(event.target.value)}
                  placeholder="O seu município"
                  className="mt-1 w-full rounded-lg border border-card-border bg-white px-3 py-3 dark:bg-neutral-900"
                />
                {municipiosSugeridos.length > 0 && (
                  <datalist id={`municipios-${provincia}`}>
                    {municipiosSugeridos.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                )}
              </label>
            </div>
          )}
          {opcao === 'automatica' && (
            <div className="mt-4">
              <p className="text-sm text-neutral-600 dark:text-cream-text">A localização aproximada será arredondada a duas casas decimais antes de ser enviada. Não guardamos coordenadas exactas.</p>
              <button type="button" disabled={pendente} onClick={obterLocalizacao} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-card-border px-4 py-2 text-sm font-semibold disabled:opacity-50">
                {pendente && <IosSpinner className="h-4 w-4" />}
                {pendente ? 'A obter localização...' : 'Obter localização aproximada'}
              </button>
              {latitude !== null && longitude !== null && <p className="mt-2 text-sm text-green-700 dark:text-green-300">Localização aproximada obtida.</p>}
            </div>
          )}
        </>
      ) : (
        <>
          <h3 className="font-semibold text-ink dark:text-cream">Geolocalização aproximada (opcional)</h3>
          <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">Complementa a província e o município obrigatórios. Só são usadas coordenadas arredondadas a duas casas decimais.</p>
          <button type="button" disabled={pendente} onClick={obterLocalizacao} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-card-border px-4 py-2 text-sm font-semibold disabled:opacity-50">
            {pendente && <IosSpinner className="h-4 w-4" />}
            {pendente ? 'A obter localização...' : 'Adicionar localização aproximada'}
          </button>
          {latitude !== null && longitude !== null && <p className="mt-2 text-sm text-green-700 dark:text-green-300">Localização aproximada adicionada.</p>}
        </>
      )}
      {erro && <p role="status" className="mt-3 text-sm text-red-700 dark:text-red-300">{erro}</p>}
    </section>
  )
}

'use client'

import { useEffect, useState } from 'react'

const CHAVE = 'nm-intro-visto'
const DURACAO_MS = 1400

/**
 * Abertura da home: o pino cai, o nome aparece e a abertura desaparece sozinha.
 * Mostra-se só uma vez por sessão, não aparece com "reduzir movimento" e salta-se com toque ou Esc.
 * A página por baixo já está renderizada; esta camada só cobre o ecrã durante a animação.
 */
export function HomeIntro() {
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    let jaVisto = false
    let fim: number | undefined
    try {
      jaVisto = sessionStorage.getItem(CHAVE) === '1'
    } catch {
      jaVisto = true
    }
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (jaVisto || reduzir) return

    try {
      sessionStorage.setItem(CHAVE, '1')
    } catch {
      /* sem armazenamento: a abertura pode repetir-se, o que é aceitável */
    }
    const abrir = window.setTimeout(() => {
      setVisivel(true)
      fim = window.setTimeout(() => setVisivel(false), DURACAO_MS)
    }, 0)

    const saltar = () => setVisivel(false)
    const aoTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') saltar()
    }
    window.addEventListener('keydown', aoTecla)
    return () => {
      window.clearTimeout(abrir)
      if (fim !== undefined) window.clearTimeout(fim)
      window.removeEventListener('keydown', aoTecla)
    }
  }, [])

  if (!visivel) return null

  return (
    <div className="nm-intro" onClick={() => setVisivel(false)} aria-hidden="true">
      <div className="nm-intro-stack">
        <svg className="nm-intro-pin" viewBox="0 0 100 120" aria-hidden="true">
          <path d="M50 4C26.8 4 8 22.8 8 46c0 28 42 70 42 70s42-42 42-70C92 22.8 73.2 4 50 4Z" fill="#FF5A36" />
          <circle cx="50" cy="44" r="15" className="nm-intro-ponto" />
        </svg>
        <span className="nm-intro-anel" />
        <span className="nm-intro-nome">
          <span className="nm-intro-negó">Negó</span>
          <span className="nm-intro-mapa">Mapa</span>
        </span>
      </div>
    </div>
  )
}

// Escolha do utilizador sobre cookies de análise (T12). Fica só no navegador deste utilizador.
export type Consentimento = 'aceite' | 'recusado'

export const CHAVE_CONSENTIMENTO = 'negomapa-consentimento-analytics'
export const EVENTO_CONSENTIMENTO = 'negomapa:consentimento'

export function lerConsentimento(): Consentimento | null {
  try {
    const valor = window.localStorage.getItem(CHAVE_CONSENTIMENTO)
    return valor === 'aceite' || valor === 'recusado' ? valor : null
  } catch {
    return null
  }
}

export function guardarConsentimento(valor: Consentimento | null): void {
  try {
    if (valor === null) window.localStorage.removeItem(CHAVE_CONSENTIMENTO)
    else window.localStorage.setItem(CHAVE_CONSENTIMENTO, valor)
  } catch {
    // Sem armazenamento disponível o banner volta a aparecer na próxima visita.
  }
  window.dispatchEvent(new Event(EVENTO_CONSENTIMENTO))
}

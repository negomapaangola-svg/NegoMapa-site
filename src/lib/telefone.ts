/**
 * Telefones angolanos (UX U14, lei de Postel: aceitar variantes, emitir um formato).
 * Aceita +244, 00244, 244, zero inicial, espaços, hífens e parênteses.
 * Forma canónica: "244" + 9 dígitos. Móveis começam por 9; fixos por 2.
 */
export function normalizarTelefoneAngolano(valor: string | null | undefined): string | null {
  if (!valor) return null
  let digitos = valor.replace(/\D/g, '')
  if (digitos.startsWith('00')) digitos = digitos.slice(2)
  if (digitos.startsWith('244') && digitos.length === 12) digitos = digitos.slice(3)
  else if (digitos.length === 10 && digitos.startsWith('0')) digitos = digitos.slice(1)
  return /^[92]\d{8}$/.test(digitos) ? `244${digitos}` : null
}

export function telefoneAngolanoValido(valor: string | null | undefined): boolean {
  return normalizarTelefoneAngolano(valor) !== null
}

/** Ligação wa.me só para números móveis válidos; senão null (nunca cria ligações incompletas). */
export function linkWhatsApp(valor: string | null | undefined, mensagem?: string): string | null {
  const numero = normalizarTelefoneAngolano(valor)
  if (!numero || !numero.startsWith('2449')) return null
  return `https://wa.me/${numero}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`
}

export const EXEMPLO_TELEFONE = 'Ex.: 923 456 789 ou +244 923 456 789'

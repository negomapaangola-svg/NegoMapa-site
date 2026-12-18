/**
 * Registo de erros sem dados pessoais (auditoria M5).
 *
 * Os erros do Supabase podem trazer o valor que causou a falha (por exemplo,
 * "Key (email)=(...) already exists"). Por isso regista-se só o contexto e o
 * código do erro, nunca o objeto completo.
 */
export function registarErro(contexto: string, erro: unknown): void {
  const codigo =
    typeof erro === 'object' && erro !== null && 'code' in erro && typeof (erro as { code?: unknown }).code === 'string'
      ? (erro as { code: string }).code
      : undefined
  console.error(contexto, codigo ? `[código ${codigo}]` : '[sem código]')
}

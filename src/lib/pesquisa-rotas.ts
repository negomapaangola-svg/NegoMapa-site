/**
 * Onde aparece a barra de pesquisa global do cabeçalho.
 * Só nas páginas de catálogo (produto, serviços, empresas, profissionais e vagas),
 * na lista e no detalhe. Painéis, contas, formulários e páginas institucionais não a mostram.
 */
const LISTAGENS = /^\/(servicos|empresas|profissionais|vagas)\/?$/
const DETALHES = /^\/(produto|servico|empresa|profissional|vaga)\/([^/]+)\/?$/
const SEGMENTOS_RESERVADOS = new Set(['painel', 'pedido'])

export function rotaTemPesquisaGlobal(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  if (LISTAGENS.test(pathname)) return true
  const detalhe = DETALHES.exec(pathname)
  return Boolean(detalhe && !SEGMENTOS_RESERVADOS.has(detalhe[2]))
}

import { redirect } from 'next/navigation'

// Rota duplicada removida: a página canónica é /conta/configuracoes/localizacao.
export default function ConfiguracoesLocalizacaoLegadoPage() {
  redirect('/conta/configuracoes/localizacao')
}

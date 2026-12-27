import { redirect } from 'next/navigation'

// Rota duplicada removida: as opções de conta estão em /conta/configuracoes.
export default function ConfiguracoesContaSegurancaLegadoPage() {
  redirect('/conta/configuracoes')
}

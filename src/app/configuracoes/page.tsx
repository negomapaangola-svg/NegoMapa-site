import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/auth'

// Hub de configurações único: /conta/configuracoes. Esta rota mantém links antigos.
export default async function ConfiguracoesLegadoPage() {
  if (await isAdmin()) redirect('/admin')
  redirect('/conta/configuracoes')
}

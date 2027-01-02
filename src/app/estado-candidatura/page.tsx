import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { MainLayout } from '@/components/layout/MainLayout'
import { getUser, isAdmin } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { logoutAction } from '@/lib/actions/logout'
import { FormConfirmado } from '@/components/ui/ConfirmarAcao'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { CONFIRMAR_TERMINAR_SESSAO } from '@/lib/confirmacoes'

export const metadata: Metadata = {
  title: 'Estado da candidatura | NegóMapa',
  robots: { index: false, follow: false },
}

type EstadoCandidatura = {
  status: 'pending' | 'rejected' | 'approved'
  tipo: 'profissional' | 'empresa'
  display_name: string
  review_reason: string | null
  requested_at: string
  reviewed_at: string | null
}

export default async function EstadoCandidaturaPage() {
  if (await isAdmin()) redirect('/admin')
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('my_account_application_status')
  if (error) throw new Error('Não foi possível consultar o estado da candidatura.')
  const candidatura = data as EstadoCandidatura | null
  if (!candidatura) redirect('/escolher-tipo')

  const profissional = candidatura.tipo === 'profissional'
  const destino = profissional ? '/cadastrar-profissional' : '/cadastrar-empresa'

  return (
    <MainLayout ocultarCabecalho>
      <section className="min-h-[70vh] bg-white px-4 py-10 dark:bg-navy-dark sm:py-14">
        <div className="mx-auto max-w-xl rounded-xl border border-card-border bg-white p-6 shadow-sm dark:bg-neutral-800 sm:p-8">
          <div className="mb-6 flex justify-center">
            <Image src="/identidade/logo-negomapa-fundo-claro.svg" alt="NegóMapa" width={240} height={52} priority className="h-auto w-48 dark:hidden" />
            <Image src="/identidade/logo-negomapa-fundo-escuro.svg" alt="NegóMapa" width={240} height={52} priority className="hidden h-auto w-48 dark:block" />
          </div>
          <p className="text-center text-sm font-semibold text-orange-600 dark:text-orange-400">Estado da candidatura</p>
          <h1 className="mt-2 text-center text-2xl font-semibold text-ink dark:text-cream">
            {candidatura.status === 'pending' ? 'Candidatura pendente' : candidatura.status === 'rejected' ? 'Candidatura não aprovada' : 'Candidatura aprovada'}
          </h1>
          <p className="mt-4 text-center text-neutral-600 dark:text-cream-text">
            {candidatura.display_name} · {profissional ? 'Profissional' : 'Empresa'}
          </p>

          {candidatura.status === 'pending' && (
            <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              A candidatura está em análise pela equipa NegóMapa. Ainda não existe uma conta activa nem acesso ao painel. Receberá a decisão depois da avaliação.
            </div>
          )}

          {candidatura.status === 'rejected' && (
            <div className="mt-6 space-y-3 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
              <p className="text-sm font-semibold text-red-900 dark:text-red-200">Motivo da rejeição</p>
              <p className="whitespace-pre-wrap text-sm text-red-800 dark:text-red-300">{candidatura.review_reason || 'A equipa não aprovou esta candidatura.'}</p>
              <p className="text-sm text-neutral-700 dark:text-cream-text">Os dados anteriores da candidatura foram eliminados. Pode preencher e enviar uma nova candidatura.</p>
            </div>
          )}

          {candidatura.status === 'approved' && (
            <div className="mt-6 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100">
              A sua conta foi aprovada. Já pode entrar e utilizar o painel correspondente.
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3">
            {candidatura.status === 'rejected' && (
              <Link href={destino} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">
                Editar e enviar novamente
              </Link>
            )}
            {candidatura.status === 'approved' && (
              <Link href={profissional ? '/profissional/painel' : '/empresa/painel'} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">
                Entrar na minha conta
              </Link>
            )}
            {candidatura.status === 'pending' && (
              <FormConfirmado action={logoutAction} confirmacao={CONFIRMAR_TERMINAR_SESSAO}>
                <FormSubmitButton pendingText="A terminar sessão…" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-card-border px-4 py-2 text-sm font-semibold text-ink dark:text-cream">
                  Terminar sessão
                </FormSubmitButton>
              </FormConfirmado>
            )}
            <Link href="/" className="text-center text-sm font-medium text-orange-700 hover:underline dark:text-orange-400">Voltar ao início</Link>
          </div>
        </div>
      </section>
    </MainLayout>
  )
}

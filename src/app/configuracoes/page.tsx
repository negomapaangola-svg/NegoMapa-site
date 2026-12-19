import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser, isAdmin } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Configurações | NegóMapa',
  description: 'Gira as preferências, notificações e privacidade da sua conta NegóMapa.',
  robots: { index: false, follow: false },
}

const itens = [
  { id: 'password', titulo: 'Palavra-passe', descricao: 'Altere a palavra-passe da sua conta.', href: '/conta/configuracoes/palavra-passe', acao: 'Alterar palavra-passe' },
  { id: 'location', titulo: 'Localização', descricao: 'Consulte e actualize a localização associada ao seu perfil.', href: '/conta/configuracoes/localizacao', acao: 'Gerir localização' },
  { id: 'delete', titulo: 'Eliminar conta', descricao: 'Consulte as consequências e inicie o processo de eliminação.', href: '/conta/configuracoes/eliminar-conta', acao: 'Gerir eliminação' },
]

export default async function ConfiguracoesPage() {
  if (await isAdmin()) redirect('/admin')
  const user = await getUser()

  if (!user) redirect('/login?redirectTo=/configuracoes')

  return (
    <MainLayout>
      <main id="main-content" className="min-h-[60vh] bg-cream px-4 py-10 dark:bg-navy-dark sm:py-14">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700 dark:text-orange-300">
              A minha conta
            </p>
            <h1 className="mt-2 text-3xl font-bold text-ink dark:text-cream">Configurações</h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">
              Escolha a área da conta que pretende gerir.
            </p>
          </header>

          <section className="grid gap-3 sm:grid-cols-2" aria-label="Áreas de configuração">
            {itens.map((item) => (
              <Card key={item.id} variant="liquid" padding="md" className="h-full">
                <CardHeader className="pb-2">
                  <CardTitle as="h2" className="text-lg">{item.titulo}</CardTitle>
                  <CardDescription>{item.descricao}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-9 items-center rounded-lg border border-card-border px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-orange-500 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-cream dark:hover:text-orange-300"
                  >
                    {item.acao}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </section>
        </div>
      </main>
    </MainLayout>
  )
}

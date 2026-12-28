import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getContaSnapshot } from '@/lib/actions/conta'
import { cadastroClienteCompleto } from '@/lib/cadastro-cliente'

export const metadata: Metadata = { title: 'Perfil | NegóMapa' }

function Info({ label, value }: { label: string; value?: string | number | null }) {
  return <div className="min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
    <dt className="text-xs font-medium text-slate-500">{label}</dt>
    <dd className="mt-1 break-words text-sm font-medium text-slate-900 dark:text-slate-100">{value == null || value === '' ? 'Não indicado' : value}</dd>
    <Link href="/conta/perfil/editar" className="mt-2 inline-flex min-h-8 items-center text-xs font-semibold text-orange-700 hover:underline dark:text-orange-300">Editar este dado</Link>
  </div>
}

function Section({ title, description, href, children }: { title: string; description?: string; href: string; children: ReactNode }) {
  return <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div>
      <Link href={href} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:border-orange-500 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-slate-700 dark:text-slate-100">Editar</Link>
    </div>
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
  </section>
}

export default async function ContaPerfilPage() {
  const data = await getContaSnapshot()
  if (!data) return null
  // Conta de cliente sem cadastro concluído: encaminha para completar os dados em vez de mostrar um perfil vazio.
  if (data.accountType === 'cliente' && !cadastroClienteCompleto(data.profile)) redirect('/cadastrar-cliente')
  const professional = data.accountType === 'profissional'
  const company = data.accountType === 'empresa'
  const p = data.professional
  const c = data.company
  const name = professional ? p?.nome : company ? c?.name : data.profile.nome
  const kind = professional ? 'Profissional' : company ? 'Empresa' : 'Cliente'

  return <main className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">Perfil</h1><p className="mt-1 text-sm text-slate-500">Consulte os dados associados à sua conta. Para alterar qualquer informação, use o botão Editar da respectiva secção.</p></div>
      <Link href="/conta" className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:border-orange-500 dark:border-slate-700">Voltar à conta</Link>
    </header>

    <section className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-xl font-semibold text-slate-500 dark:bg-slate-800">{(name?.[0] ?? 'N').toUpperCase()}</div>
      <div className="min-w-0"><h2 className="truncate text-lg font-semibold">{name || 'Perfil sem nome'}</h2><p className="text-sm text-slate-500">{kind} · {data.user.email}</p></div>
    </section>

    <Section title="Dados pessoais e contactos" description="Informações básicas e formas de contacto." href="/conta/perfil/editar#dados-pessoais">
      <Info label="Nome" value={name} />
      <Info label="Email de acesso" value={data.user.email} />
      <Info label="Telefone" value={professional ? p?.telefone : company ? c?.phone : data.profile.telefone} />
      <Info label="WhatsApp" value={professional ? p?.whatsapp : company ? c?.whatsapp : data.profile.whatsapp} />
    </Section>

    {professional && p && <Section title="Dados profissionais" description="Informações apresentadas no seu perfil profissional." href="/conta/perfil/editar#dados-profissionais">
      <Info label="Categoria / profissão" value={p.categoria_id} />
      <Info label="Especialidades" value={Array.isArray(p.especialidades) ? p.especialidades.join(', ') : null} />
      <Info label="Experiência" value={p.experiencia_faixa} />
      <Info label="Disponibilidade" value={data.details.disponibilidade ?? p.disponibilidade} />
      <Info label="Apresentação" value={p.bio} />
      <Info label="Formação" value={data.details.formacao} />
    </Section>}

    {company && c && <Section title="Dados da empresa" description="Informações institucionais e de actividade." href="/conta/perfil/editar#dados-empresa">
      <Info label="Nome da empresa" value={c.name} />
      <Info label="Sector" value={c.sector} />
      <Info label="Email empresarial" value={c.email} />
      <Info label="Telefone" value={c.phone} />
      <Info label="WhatsApp" value={c.whatsapp} />
      <Info label="Website" value={c.website} />
      <Info label="Descrição" value={c.description} />
    </Section>}

    <Section title="Localização" description="Província, município e outros dados de localização." href="/conta/perfil/editar#localizacao">
      <Info label="Província" value={professional ? p?.provincia : company ? c?.province : data.profile.localizacao_provincia} />
      <Info label="Município" value={professional ? p?.municipio : company ? c?.city : data.profile.localizacao_municipio} />
      <Info label="Bairro" value={professional ? p?.bairro : company ? c?.bairro : data.profile.localizacao_bairro} />
      {company && <><Info label="Rua" value={c?.rua} /><Info label="Referência" value={c?.referencia_localizacao} /></>}
    </Section>

    {!professional && !company && <Section title="Preferências e formação" description="Preferências guardadas na sua conta." href="/conta/perfil/editar#localizacao">
      <Info label="Preferências" value={data.details.preferencias} />
      <Info label="Formação" value={data.details.formacao} />
    </Section>}

    <p className="text-xs text-slate-500">Por segurança, o email utilizado para iniciar sessão é apresentado apenas para consulta.</p>
  </main>
}

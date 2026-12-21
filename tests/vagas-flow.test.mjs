import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('contas cliente e profissional activas podem candidatar-se e acompanhar candidaturas; empresa e admin não', async () => {
  const detail = await read('../src/app/vaga/[slug]/page.tsx')
  const form = await read('../src/app/vaga/[slug]/_components/CandidaturaForm.tsx')
  const actions = await read('../src/lib/actions/candidaturas.ts')
  const candidatePage = await read('../src/app/candidaturas/page.tsx')

  assert.ok(detail.includes('<CandidaturaForm vagaId={vaga.id} />'))
  assert.ok(form.includes("criarCandidatura(vagaId, formData)"))
  assert.ok(actions.includes(".insert({"))
  assert.ok(actions.includes("['cliente', 'profissional'].includes(perfil?.account_type ?? '')"))
  assert.ok(actions.includes("if (await isAdmin()) return { success: false, error: 'Contas administrativas não podem candidatar-se a vagas.' }"))
  assert.ok(actions.includes("Apenas contas de cliente ou profissional activas podem candidatar-se a vagas."))
  assert.ok(actions.includes("estado: 'enviada'"))
  assert.ok(candidatePage.includes('listarMinhasCandidaturas()'))
  assert.ok(actions.includes("Esta área está disponível apenas para contas de cliente ou profissional activas."))
  assert.ok(candidatePage.includes('As Minhas Candidaturas'))
})

test('empresa só gere candidaturas das suas empresas aprovadas e activas', async () => {
  const actions = await read('../src/lib/actions/candidaturas.ts')
  const page = await read('../src/app/empresa/painel/candidaturas/page.tsx')

  assert.ok(actions.includes("perfil?.account_type !== 'empresa'"))
  assert.ok(actions.includes(".eq('is_approved', true)"))
  assert.ok(actions.includes(".eq('estado', 'aprovado')"))
  assert.ok(actions.includes('idsEmpresas.includes(vagaEmpresaId)'))
  assert.ok(page.includes('listarCandidaturasDaEmpresa(company.id)'))
})

test('cada actualização de estado notifica o candidato e respeita transições finais', async () => {
  const actions = await read('../src/lib/actions/candidaturas.ts')
  const companyUi = await read('../src/app/empresa/painel/candidaturas/_components/CandidaturasEmpresa.tsx')
  const candidateUi = await read('../src/app/candidaturas/page.tsx')

  assert.ok(actions.includes('TRANSICOES_POR_ESTADO'))
  assert.match(actions, /aceite:\s*\[\]/)
  assert.match(actions, /rejeitada:\s*\[\]/)
  assert.match(actions, /arquivada:\s*\[\]/)
  assert.ok(actions.includes("'candidatura_estado'"))
  assert.ok(companyUi.includes('PROXIMOS_ESTADOS'))
  assert.ok(candidateUi.includes('ESTADO_ROTULO[candidatura.estado]'))
})

test('vaga encerrada não aceita novas candidaturas e duplicados são impedidos', async () => {
  const actions = await read('../src/lib/actions/candidaturas.ts')
  const migration = await read('../supabase/migrations/20261117231159_vagas_encerramento_seguro.sql')

  assert.ok(actions.includes("error.code === '23505'"))
  assert.ok(migration.includes('encerrada_em IS NULL'))
  assert.ok(migration.includes('candidaturas_vaga_user_unica'))
})

test('migração protege transições no PostgreSQL sem expor a função de trigger', async () => {
  const migration = await read('../supabase/migrations/20261220171038_candidaturas_transicoes_seguras.sql')
  const rollback = await read('../supabase/rollback/20261220171038_candidaturas_transicoes_seguras.sql')
  const sqlTest = await read('../supabase/tests/candidaturas_transicoes.sql')
  const baseline = await read('../supabase/baseline/applied-migrations.txt')

  assert.ok(migration.includes('SECURITY INVOKER'))
  assert.ok(migration.includes('REVOKE ALL ON FUNCTION'))
  assert.ok(migration.includes('candidaturas_validar_transicao_estado'))
  assert.ok(migration.includes("OLD.estado = 'em_analise'"))
  assert.ok(rollback.includes('DROP TRIGGER IF EXISTS'))
  assert.ok(sqlTest.includes('WHEN check_violation'))
  assert.ok(baseline.includes('20261220171038|candidaturas_transicoes_seguras'))
})

test('página pública da vaga organiza identificação, abas e acção fixa de candidatura', async () => {
  const page = await read('../src/app/vaga/[slug]/page.tsx')
  const tabs = await read('../src/app/vaga/[slug]/_components/VagaTabs.tsx')
  const header = await read('../src/components/layout/Header.tsx')

  assert.ok(page.includes('<VagaTabs'))
  assert.ok(page.includes('Salário'))
  assert.ok(page.includes('Empresa:'))
  assert.ok(page.includes('Localização:'))
  assert.ok(page.includes('Publicada:'))
  assert.ok(tabs.includes("const abas = ['Detalhes', 'Requisitos', 'Avaliações']"))
  assert.ok(tabs.includes('Descrição da Vaga'))
  assert.ok(tabs.includes('Mostrar mais'))
  assert.ok(tabs.includes('fixed inset-x-0 bottom-0'))
  assert.ok(tabs.includes('Enviar candidatura'))
  assert.ok(tabs.includes('role="dialog"'))
  assert.ok(header.includes('isVagaPage && "absolute left-1/2 -translate-x-1/2"'))
  assert.ok(header.includes('aria-label="Voltar às vagas"'))
})

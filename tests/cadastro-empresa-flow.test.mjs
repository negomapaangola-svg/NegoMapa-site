import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('cadastro cliente exige nome, morada e telefone antes de atribuir o papel', async () => {
  const form = await read('../src/app/registar/_components/RegistarForm.tsx')
  const callback = await read('../src/app/auth/callback/route.ts')
  const migration = await read('../supabase/migrations/20270101103403_separar_candidaturas_de_contas_cliente.sql')
  const profile = await read('../src/app/conta/perfil/page.tsx')

  for (const field of ['nomeCliente', 'moradaCliente', 'telefoneCliente']) assert.ok(form.includes(field))
  assert.ok(form.includes('required disabled={a_submeter}'))
  assert.ok(form.includes("finalizarCadastroClienteInicial({ nome: nomeCliente, morada: moradaCliente, telefone: telefoneCliente })"))
  assert.ok(callback.includes("if (tipoRegisto === 'cliente')"))
  assert.ok(callback.includes("complete_customer_signup"))
  assert.ok(migration.includes("p_morada text"))
  assert.ok(profile.includes('A conta de cliente utiliza apenas nome, morada e telefone.'))
})

test('profissional e empresa submetem candidatura sem se tornarem clientes', async () => {
  const form = await read('../src/app/registar/_components/RegistarForm.tsx')
  const callback = await read('../src/app/auth/callback/route.ts')
  const professional = await read('../src/lib/actions/profissional-painel.ts')
  const company = await read('../src/lib/actions/conversao-conta.ts')
  const migration = await read('../supabase/migrations/20270101103403_separar_candidaturas_de_contas_cliente.sql')

  assert.ok(form.includes("tipo === 'profissional' ? '/cadastrar-profissional' : '/cadastrar-empresa'"))
  assert.ok(callback.includes("tipoRegisto === 'profissional'"))
  assert.ok(callback.includes("tipoRegisto === 'empresa'"))
  assert.ok(!callback.includes("escolherTipoConta('cliente')"))
  assert.ok(professional.includes("!perfilConta || perfilConta.account_type !== null"))
  assert.ok(company.includes("!perfil || perfil.account_type !== null"))
  assert.ok(migration.includes("account_type is null"))
})

test('login encaminha pendentes e rejeitados para a página de estado', async () => {
  const login = await read('../src/lib/actions/login.ts')
  const status = await read('../src/app/estado-candidatura/page.tsx')
  const migration = await read('../supabase/migrations/20270101103403_separar_candidaturas_de_contas_cliente.sql')

  assert.ok(login.includes("rpc('my_account_application_status')"))
  assert.ok(login.includes("redirect('/estado-candidatura')"))
  assert.ok(status.includes('Candidatura pendente'))
  assert.ok(status.includes('Motivo da rejeição'))
  assert.ok(status.includes('Editar e enviar novamente'))
  assert.ok(status.includes('Entrar na minha conta'))
  assert.ok(status.includes('action={logoutAction}'))
  assert.ok(migration.includes('my_account_application_status'))
})

test('rejeição elimina dados profissionais e empresariais e mantém motivo no pedido', async () => {
  const migration = await read('../supabase/migrations/20270101103403_separar_candidaturas_de_contas_cliente.sql')
  const companyAction = await read('../src/lib/actions/empresas.ts')
  const professionalAction = await read('../src/lib/actions/profissionais-admin.ts')
  const storage = await read('../src/lib/storage-admin.ts')

  assert.ok(migration.includes("delete from public.profissionais where user_id = v_request.user_id"))
  assert.ok(migration.includes("delete from public.companies where user_id = v_request.user_id"))
  assert.ok(migration.includes("review_reason = btrim(p_reason)"))
  assert.ok(companyAction.includes("rpc('admin_rejeitar_empresa'"))
  assert.ok(professionalAction.includes("rpc('admin_avaliar_profissional'"))
  assert.ok(storage.includes("admin.storage.from(bucket).remove"))
})

test('aprovação só atribui o tipo solicitado e activa o perfil correspondente', async () => {
  const migration = await read('../supabase/migrations/20270101103524_sincronizar_aprovacao_candidaturas.sql')
  assert.ok(migration.includes("account_type = v_request.requested_account_type"))
  assert.ok(migration.includes("set estado = 'aprovado'"))
  assert.ok(migration.includes("set is_approved = true"))
})

test('candidaturas ficam desactivadas até aprovação e podem ser reenviadas após rejeição', async () => {
  const lifecycle = await read('../supabase/migrations/20270101104340_desativar_identidades_ate_aprovacao.sql')
  const baseType = await read('../supabase/migrations/20270101104453_candidaturas_sem_tipo_cliente_base.sql')
  const company = await read('../src/lib/actions/conversao-conta.ts')
  const professional = await read('../src/lib/actions/profissional-painel.ts')

  assert.ok(lifecycle.includes("account_status='deactivated', is_active=false"))
  assert.ok(lifecycle.includes("account_status = 'deactivated' and is_active is false"))
  assert.ok(lifecycle.includes("account_status = 'active' and is_active is true"))
  assert.ok(company.includes("estadoAnterior?.status === 'rejected'"))
  assert.ok(professional.includes("estadoAnterior?.status === 'rejected'"))
  assert.ok(baseType.includes("'sem_conta'"))
})

test('a base de dados bloqueia atribuição automática do papel cliente', async () => {
  const guard = await read('../supabase/migrations/20270101105704_proteger_atribuicao_tipo_conta_por_fluxo.sql')
  const oldAction = await read('../src/lib/actions/perfil-pessoal.ts')

  assert.ok(guard.includes("new.account_type = 'cliente'"))
  assert.ok(guard.includes("negomapa.customer_signup"))
  assert.ok(guard.includes("negomapa.account_lifecycle"))
  assert.ok(guard.includes("O tipo cliente só pode ser atribuído pelo formulário completo de cadastro."))
  assert.ok(oldAction.includes("metadata.registration_type !== 'cliente'"))
  assert.ok(oldAction.includes("complete_customer_signup"))
})

test('cadastro empresarial isola rascunhos por utilizador e persiste campos V2 sem depender da flag', async () => {
  const page = await read('../src/app/cadastrar-empresa/page.tsx')
  const action = await read('../src/lib/actions/conversao-conta.ts')
  const steps = await read('../src/app/cadastrar-empresa/_components/etapas.tsx')

  assert.ok(page.includes('cadastro-empresa-${user.id}'))
  assert.ok(page.includes('draftKey={draftKey}'))
  assert.ok(action.includes('payload.categorias = categorias'))
  assert.ok(action.includes('payload.tipo_documento_legalizacao'))
  assert.ok(action.includes('website = typeof dados.website'))
  assert.ok(action.includes('documentoPath.startsWith(`${user.id}/`)'))
  assert.ok(action.includes('new Set(categorias).size !== categorias.length'))
  assert.ok(steps.includes('As categorias e a faixa de preço são guardadas com o registo da empresa.'))
})

test('cadastro empresarial valida URL, legalização e categorias no servidor', async () => {
  const action = await read('../src/lib/actions/conversao-conta.ts')
  assert.ok(action.includes("['http:', 'https:'].includes(url.protocol)"))
  assert.ok(action.includes("['sim', 'nao', 'ainda_nao', 'legalizada'].includes(estadoLegalizacao)"))
  assert.ok(action.includes('categorias.length > 20'))
  assert.ok(action.includes('!documentoPath || !tipoDocumento'))
})

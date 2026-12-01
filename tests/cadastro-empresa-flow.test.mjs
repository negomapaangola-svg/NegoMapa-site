import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('cadastro directo escolhe apenas cliente e exige conta activa antes do formulário', async () => {
  const page = await read('../src/app/cadastrar-empresa/page.tsx')
  const action = await read('../src/lib/actions/perfil-pessoal.ts')
  const callback = await read('../src/app/auth/callback/route.ts')
  const companyAction = await read('../src/lib/actions/conversao-conta.ts')

  assert.ok(page.includes('await escolherTipoConta("cliente")'))
  assert.ok(page.includes('await verificarPodeCriarEmpresa()'))
  assert.ok(callback.includes("safeNext === '/cadastrar-empresa'"))
  assert.ok(callback.includes("perfilActualizado?.account_type === 'cliente'"))
  assert.ok(callback.includes("perfilActualizado.account_status === 'active'"))
  assert.ok(action.includes("perfil.account_status !== 'active'"))
  assert.ok(companyAction.includes("perfil.account_status !== 'active'"))
})

test('submissão mantém aprovação administrativa e remove uploads quando falha', async () => {
  const page = await read('../src/app/cadastrar-empresa/page.tsx')
  const companyAction = await read('../src/lib/actions/conversao-conta.ts')

  assert.ok(companyAction.includes("rpc('create_company_profile_and_request'"))
  assert.ok(page.includes('storage.from("empresas-logos").remove([logoPath])'))
  assert.ok(page.includes('storage.from("documentos-privados").remove([docPath])'))
  assert.match(page, /if \(!resultado\.success\)[\s\S]*?await limparUploadsOrfaos\(\)/)
  assert.ok(page.includes('empresaCriada = true'))
  assert.ok(page.includes('if (!empresaCriada) await limparUploadsOrfaos()'))
})

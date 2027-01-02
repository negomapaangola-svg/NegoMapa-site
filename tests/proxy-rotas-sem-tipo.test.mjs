import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('contas sem tipo podem chegar às rotas de escolha e cadastro inicial', async () => {
  const proxy = await read('../src/proxy.ts')
  for (const rota of ['/escolher-tipo', '/cadastrar-cliente', '/cadastrar-profissional', '/cadastrar-empresa', '/estado-candidatura']) {
    assert.ok(proxy.includes(`'${rota}'`), `o proxy deve permitir ${rota} sem tipo de conta`)
  }
  assert.ok(proxy.includes("rota + '/'"), 'as subrotas das rotas permitidas também devem passar')
})

test('o botão de escolha mostra estado pendente até a navegação terminar', async () => {
  const button = await read('../src/components/perfil/EscolhaTipoConta.tsx')
  assert.ok(button.includes('useTransition'))
  assert.ok(button.includes('startTransition'))
  assert.ok(button.includes('loading={isPending}'))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('o menu não mostra a opção Conta', async () => {
  const navegacao = await read('../src/lib/navegacao.ts')
  const header = await read('../src/components/layout/Header.tsx')
  assert.ok(navegacao.includes("id:'minha-conta',rotulo:'Conta',rota:'/conta',regras:['utilizador'],locais:[]"))
  assert.ok(!navegacao.includes("itens:['minha-conta'"))
  assert.ok(!header.includes("'minha-conta'"))
})

test('as páginas de senha não têm texto explicativo dentro do cartão', async () => {
  const redefinir = await read('../src/app/redefinir-senha/page.tsx')
  const recuperar = await read('../src/app/recuperar-senha/page.tsx')
  assert.ok(!redefinir.includes('Como funciona a recuperação de senha'))
  assert.ok(!recuperar.includes('Introduza o e-mail da sua conta para receber'))
})

test('os dados da empresa são editáveis dentro da folha inferior do painel', async () => {
  const painel = await read('../src/app/empresa/painel/page.tsx')
  const form = await read('../src/app/empresa/painel/_components/EditarDadosEmpresaForm.tsx')
  const acao = await read('../src/lib/actions/empresa-dados.ts')
  assert.ok(painel.includes('<FolhaInferior') && painel.includes('<EditarDadosEmpresaForm'))
  assert.ok(acao.includes(".eq('user_id', user.id)"), 'a atualização deve confirmar o dono da empresa')
  assert.ok(form.includes('atualizarDadosEmpresa'))
})

test('o cartão de empresa usa a mesma estrutura do cartão de produto', async () => {
  const catalogo = await read('../src/components/ui/CatalogComponents.tsx')
  const empresa = catalogo.slice(catalogo.indexOf('export function CompanyCard'), catalogo.indexOf('export function ProfessionalCard'))
  const produto = catalogo.slice(catalogo.indexOf('export function ProductCard'), catalogo.indexOf('export function ServiceCard'))
  for (const marca of ['aspect-[4/3]', 'p-4', "after:absolute after:inset-0", 'mt-auto space-y-3 border-t border-card-border pt-3', 'relative z-10']) {
    assert.ok(empresa.includes(marca), `cartão de empresa deve ter ${marca}`)
    assert.ok(produto.includes(marca), `cartão de produto deve ter ${marca}`)
  }
})

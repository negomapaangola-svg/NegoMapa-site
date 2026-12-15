'use client'

import * as React from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { PROVINCIAS_ANGOLA } from '@/lib/listas-selecao'
import { criarProduto } from '@/lib/actions/produtos-pedidos'

type Categoria = { id: string; nome: string }

const campo = 'mt-1 w-full rounded-xl border border-card-border bg-white px-3 py-3 text-sm text-ink shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-800 dark:text-cream'
const rotulo = 'block text-sm font-medium text-ink dark:text-cream'

export function FormularioProduto({ empresaId, provinciaInicial, municipioInicial, categorias }: {
  empresaId: string; provinciaInicial: string; municipioInicial: string; categorias: Categoria[]
}) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [erro, setErro] = React.useState<string | null>(null)
  const [precoTipo, setPrecoTipo] = React.useState('fixo')
  const [fazEntrega, setFazEntrega] = React.useState(false)
  const [ficheiros, setFicheiros] = React.useState<File[]>([])
  const previews = React.useMemo(() => ficheiros.map(file => URL.createObjectURL(file)), [ficheiros])

  React.useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews])

  function submeter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro(null)
    const data = new FormData(event.currentTarget)
    data.set('empresa_id', empresaId)
    data.delete('imagens')
    ficheiros.forEach(file => data.append('imagens', file))
    startTransition(async () => {
      const result = await criarProduto(data)
      if (!result.success) {
        setErro(result.error ?? 'Não foi possível guardar o produto.')
        return
      }
      router.push('/empresa/painel/conteudos?produto=criado')
      router.refresh()
    })
  }

  function escolherImagens(event: React.ChangeEvent<HTMLInputElement>) {
    const seleccionadas = Array.from(event.target.files ?? []).slice(0, 6)
    setFicheiros(seleccionadas)
  }

  return (
    <form onSubmit={submeter} className="space-y-7">
      <input type="hidden" name="empresa_id" value={empresaId} />
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-ink dark:text-cream">1. Fotografias do produto</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Adicione entre 1 e 6 imagens (PNG, JPEG ou WebP; máximo 5 MB cada).</p>
        </div>
        <label className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50/60 p-5 text-center hover:bg-orange-50 dark:border-orange-800 dark:bg-orange-950/20">
          <span className="text-3xl" aria-hidden="true">＋</span>
          <span className="mt-2 font-semibold text-ink dark:text-cream">Adicionar fotografias</span>
          <span className="mt-1 text-xs text-neutral-500">A primeira imagem será a fotografia principal.</span>
          <input name="ficheiros_visuais" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={escolherImagens} className="sr-only" />
        </label>
        {previews.length > 0 && <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{previews.map((url, i) => <div key={url} className="relative aspect-square overflow-hidden rounded-xl border border-card-border"><Image src={url} alt={`Pré-visualização ${i + 1}`} width={200} height={200} unoptimized className="h-full w-full object-cover" /><span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{i === 0 ? 'Principal' : i + 1}</span></div>)}</div>}
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold text-ink dark:text-cream">2. Dados do produto</h2></div>
        <label className={rotulo}>Nome do produto *
          <input name="titulo" required minLength={3} maxLength={150} className={campo} placeholder="Ex.: Cadeira de escritório" />
        </label>
        <label className={rotulo}>Categoria *
          <select name="categoria_id" required defaultValue="" className={campo}><option value="" disabled>Seleccione uma categoria</option>{categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        </label>
        <label className={`${rotulo} sm:col-span-2`}>Descrição
          <textarea name="descricao" rows={4} maxLength={5000} className={campo} placeholder="Descreva as características e condições do produto." />
        </label>
        <label className={rotulo}>Estado do produto *
          <select name="estado_produto" defaultValue="novo" className={campo}><option value="novo">Novo</option><option value="usado">Usado</option></select>
        </label>
        <label className={rotulo}>Disponibilidade
          <select name="disponibilidade" defaultValue="disponivel_hoje" className={campo}><option value="disponivel_hoje">Disponível hoje</option><option value="sob_encomenda">Sob encomenda</option><option value="indisponivel">Indisponível</option></select>
        </label>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold text-ink dark:text-cream">3. Preço e stock</h2></div>
        <label className={rotulo}>Tipo de preço
          <select name="preco_tipo" value={precoTipo} onChange={e => setPrecoTipo(e.target.value)} className={campo}><option value="fixo">Preço definido</option><option value="sob_consulta">Sob consulta</option></select>
        </label>
        <label className={rotulo}>Quantidade em stock
          <input name="quantidade_stock" type="number" min="0" step="1" className={campo} placeholder="Opcional" />
        </label>
        {precoTipo === 'fixo' && <>
          <label className={rotulo}>Preço (Kz) *
            <input name="preco" type="number" required min="0" step="0.01" className={campo} />
          </label>
          <label className={rotulo}>Preço promocional (Kz)
            <input name="preco_promocional" type="number" min="0" step="0.01" className={campo} />
          </label>
        </>}
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold text-ink dark:text-cream">4. Localização e entrega</h2></div>
        <label className={rotulo}>Província *
          <select name="provincia" required defaultValue={provinciaInicial} className={campo}><option value="">Seleccione</option>{PROVINCIAS_ANGOLA.map(p => <option key={p}>{p}</option>)}</select>
        </label>
        <label className={rotulo}>Município
          <input name="municipio" defaultValue={municipioInicial} className={campo} />
        </label>
        <label className={rotulo}>Condição de entrega
          <select name="entrega" defaultValue="a_combinar" className={campo}><option value="gratuita">Gratuita</option><option value="paga">Paga</option><option value="a_combinar">A combinar</option></select>
        </label>
        <label className={rotulo}>WhatsApp do produto
          <input name="whatsapp" type="tel" className={campo} placeholder="Opcional" />
        </label>
        <label className="flex items-center gap-3 text-sm text-ink dark:text-cream"><input type="checkbox" name="faz_entrega" checked={fazEntrega} onChange={e => setFazEntrega(e.target.checked)} className="h-4 w-4 accent-orange-600" /> Disponibilizo entrega ao domicílio</label>
        <label className="flex items-center gap-3 text-sm text-ink dark:text-cream"><input type="checkbox" name="permite_levantamento" defaultChecked className="h-4 w-4 accent-orange-600" /> Permito levantamento</label>
        {fazEntrega && <>
          <label className={rotulo}>Custo da entrega (Kz)
            <input name="custo_entrega" type="number" min="0" step="0.01" className={campo} />
          </label>
          <label className={rotulo}>Prazo estimado
            <input name="tempo_entrega" className={campo} placeholder="Ex.: 1 a 2 dias úteis" />
          </label>
          <label className={`${rotulo} sm:col-span-2`}>Bairros abrangidos (separados por vírgula)
            <input name="bairros_entrega" className={campo} placeholder="Ex.: Maianga, Ingombota, Talatona" />
          </label>
        </>}
        <label className={`${rotulo} sm:col-span-2`}>Ponto de referência para levantamento/entrega
          <input name="ponto_referencia" className={campo} />
        </label>
      </section>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
        Depois de guardar, o produto fica registado e segue o estado de publicação definido pela plataforma. As fotografias são guardadas no armazenamento privado.
      </div>
      {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{erro}</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" disabled={pending || categorias.length === 0 || ficheiros.length === 0}>{pending ? 'A guardar produto…' : 'Guardar produto'}</Button>
      </div>
    </form>
  )
}

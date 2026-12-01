'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { Card } from '@/components/ui/Card';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
);

type Categoria = { id: string; nome: string };

type Formulario = {
  titulo: string;
  resumo: string;
  categoriaId: string;
  preco: string;
  precoPromocional: string;
  quantidadeStock: string;
  disponibilidade: string;
  fazEntrega: boolean;
  pontoReferencia: string;
  descricao: string;
};

const disponibilidade = [
  { valor: 'disponivel_hoje', rotulo: 'Disponível hoje' },
  { valor: 'so_por_encomenda', rotulo: 'Só por encomenda' },
  { valor: 'esgotado', rotulo: 'Esgotado' },
];

function criarSlug(valor: string) {
  return valor
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdicionarProdutoForm() {
  const router = useRouter();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [foto, setFoto] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aGuardar, setAGuardar] = useState(false);
  const [form, setForm] = useState<Formulario>({
    titulo: '',
    resumo: '',
    categoriaId: '',
    preco: '',
    precoPromocional: '',
    quantidadeStock: '',
    disponibilidade: 'disponivel_hoje',
    fazEntrega: false,
    pontoReferencia: '',
    descricao: '',
  });

  useEffect(() => {
    async function carregarCategorias() {
      const { data } = await supabase
        .from('categorias')
        .select('id, nome')
        .eq('ativo', true)
        .order('nome');

      setCategorias(data ?? []);
    }

    carregarCategorias();
  }, []);

  function actualizar<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  }

  async function publicarProduto(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    if (form.titulo.trim().length < 3) {
      setErro('Adicione um nome com pelo menos 3 caracteres.');
      return;
    }

    if (!form.categoriaId) {
      setErro('Escolha uma categoria para o produto.');
      return;
    }

    if (!form.preco || Number(form.preco) < 0) {
      setErro('Indique um preço válido em Kwanza.');
      return;
    }

    setAGuardar(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setErro('Inicie sessão para publicar um produto.');
        return;
      }

      const { data: empresa } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user.id)
        .eq('estado', 'aprovado')
        .maybeSingle();

      if (!empresa) {
        setErro('Não encontrámos uma empresa aprovada associada à sua conta.');
        return;
      }

      let fotoPath: string | null = null;

      if (foto) {
        fotoPath = `${crypto.randomUUID()}-${foto.name}`;
        const { error: erroUpload } = await supabase.storage
          .from('produtos')
          .upload(fotoPath, foto);

        if (erroUpload) {
          setErro('Não foi possível enviar a foto. Tente novamente.');
          return;
        }
      }

      const slug = `${criarSlug(form.titulo)}-${Math.random().toString(36).slice(2, 8)}`;

      const { data: produto, error: erroProduto } = await supabase
        .from('produtos')
        .insert({
          company_id: empresa.id,
          categoria_id: form.categoriaId,
          titulo: form.titulo.trim(),
          slug,
          descricao: form.descricao.trim() || null,
          preco: Number(form.preco),
          preco_tipo: 'fixo',
          estado_produto: 'novo',
          entrega: form.fazEntrega ? 'a_combinar' : 'gratuita',
          provincia: 'Luanda',
          whatsapp: null,
          estado_aprovacao: 'pendente',
          criado_por: user.id,
          preco_promocional: form.precoPromocional ? Number(form.precoPromocional) : null,
          quantidade_stock: form.quantidadeStock ? Number(form.quantidadeStock) : null,
          disponibilidade: form.disponibilidade,
          faz_entrega: form.fazEntrega,
          ponto_referencia: form.pontoReferencia.trim() || null,
        })
        .select('id')
        .single();

      if (erroProduto || !produto) {
        setErro('Não foi possível publicar o produto. Verifique os dados e tente novamente.');
        return;
      }

      if (fotoPath) {
        await supabase.from('produto_imagens').insert({
          produto_id: produto.id,
          url: fotoPath,
          ordem: 0,
        });
      }

      router.push('/empresa/painel/produtos');
    } catch {
      setErro('Ocorreu um erro inesperado. Tente novamente.');
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <main className="min-h-screen bg-cream pb-28 dark:bg-navy-dark">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <a href="/empresa/painel" className="text-sm text-neutral-500 hover:text-orange-500 dark:text-cream-text/70">
          ← Voltar
        </a>

        <h1 className="mt-4 text-3xl font-bold text-ink dark:text-cream">Adicionar produto</h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">
          Preencha apenas o essencial. O produto ficará pendente de aprovação.
        </p>

        <form onSubmit={publicarProduto} className="mt-6 space-y-6">
          <Card variant="liquid" padding="lg" className="border-card-border">
            <label className="block text-sm font-semibold text-ink dark:text-cream">Foto do produto</label>
            <div className="mt-3 flex aspect-square w-full items-center justify-center rounded-2xl border-2 border-dashed border-card-border bg-white/60 dark:bg-neutral-800/60">
              {foto ? (
                <img src={URL.createObjectURL(foto)} alt="Pré-visualização do produto" className="h-full w-full rounded-2xl object-cover" />
              ) : (
                <span className="text-sm text-neutral-500 dark:text-cream-text">Adicionar foto</span>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(evento) => setFoto(evento.target.files?.[0] ?? null)}
              className="mt-3 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 text-sm dark:bg-neutral-800/70 dark:text-cream"
            />
          </Card>

          <Card variant="liquid" padding="lg" className="space-y-4 border-card-border">
            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Nome do produto</label>
              <input
                value={form.titulo}
                onChange={(evento) => actualizar('titulo', evento.target.value)}
                className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
                placeholder="Ex.: Cadeira de escritório"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Para que serve</label>
              <input
                value={form.resumo}
                onChange={(evento) => actualizar('resumo', evento.target.value)}
                className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
                placeholder="Ex.: Cadeira ergonómica para escritório"
                maxLength={90}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Categoria</label>
              <select
                value={form.categoriaId}
                onChange={(evento) => actualizar('categoriaId', evento.target.value)}
                className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
                required
              >
                <option value="">Escolher categoria</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>
                ))}
              </select>
            </div>
          </Card>

          <Card variant="liquid" padding="lg" className="space-y-4 border-card-border">
            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Preço em Kz</label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.preco}
                onChange={(evento) => actualizar('preco', evento.target.value)}
                className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
                placeholder="Ex.: 25000"
                required
              />
            </div>

            {form.preco && (
              <div>
                <label className="block text-sm font-semibold text-ink dark:text-cream">Preço promocional (opcional)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.precoPromocional}
                  onChange={(evento) => actualizar('precoPromocional', evento.target.value)}
                  className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Quantidade em stock (opcional)</label>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => actualizar('quantidadeStock', String(Math.max(0, Number(form.quantidadeStock || 0) - 1)))}
                  className="h-12 w-12 rounded-xl border border-card-border bg-white/70 text-xl dark:bg-neutral-800/70 dark:text-cream"
                >-</button>
                <input
                  type="number"
                  min="0"
                  value={form.quantidadeStock}
                  onChange={(evento) => actualizar('quantidadeStock', evento.target.value)}
                  className="h-12 w-full rounded-xl border border-card-border bg-white/70 px-4 text-center dark:bg-neutral-800/70 dark:text-cream"
                />
                <button
                  type="button"
                  onClick={() => actualizar('quantidadeStock', String(Number(form.quantidadeStock || 0) + 1))}
                  className="h-12 w-12 rounded-xl border border-card-border bg-white/70 text-xl dark:bg-neutral-800/70 dark:text-cream"
                >+</button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Disponibilidade</label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {disponibilidade.map((opcao) => (
                  <button
                    key={opcao.valor}
                    type="button"
                    onClick={() => actualizar('disponibilidade', opcao.valor)}
                    className={`rounded-xl border px-2 py-3 text-xs font-semibold ${
                      form.disponibilidade === opcao.valor
                        ? 'border-orange-500 bg-orange-500 text-white'
                        : 'border-card-border bg-white/70 text-ink dark:bg-neutral-800/70 dark:text-cream'
                    }`}
                  >
                    {opcao.rotulo}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Faz entrega deste produto?</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => actualizar('fazEntrega', true)}
                  className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                    form.fazEntrega ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'
                  }`}
                >Sim</button>
                <button
                  type="button"
                  onClick={() => actualizar('fazEntrega', false)}
                  className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                    !form.fazEntrega ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'
                  }`}
                >Não</button>
              </div>
            </div>

            {form.fazEntrega && (
              <div>
                <label className="block text-sm font-semibold text-ink dark:text-cream">Ponto de referência</label>
                <input
                  value={form.pontoReferencia}
                  onChange={(evento) => actualizar('pontoReferencia', evento.target.value)}
                  className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
                  placeholder="Ex.: Perto do mercado do Cassenda"
                />
              </div>
            )}
          </Card>

          <Card variant="liquid" padding="lg" className="border-card-border">
            <label className="block text-sm font-semibold text-ink dark:text-cream">Descrição completa</label>
            <textarea
              value={form.descricao}
              onChange={(evento) => actualizar('descricao', evento.target.value)}
              rows={6}
              className="mt-2 w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
              placeholder="Descreva o produto, características, condições e forma de contacto."
            />
          </Card>

          {erro && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {erro}
            </p>
          )}

          <div className="fixed inset-x-0 bottom-0 border-t border-card-border bg-white/90 p-4 backdrop-blur dark:bg-neutral-900/90">
            <div className="mx-auto max-w-2xl">
              <button
                type="submit"
                disabled={aGuardar}
                className="w-full rounded-xl bg-orange-500 px-6 py-4 text-base font-bold text-white disabled:opacity-60"
              >
                {aGuardar ? 'A publicar...' : 'Publicar produto'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}

import { notFound, redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { MainLayout } from '@/components/layout/MainLayout';
import FazerPedidoForm from './FazerPedidoForm';

export const metadata = {
  title: 'Fazer pedido | NegóMapa',
  description: 'Confirme o seu pedido de forma simples e rápida.',
};

export default async function FazerPedidoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const user = await getUser();
  if (!user) {
    redirect(`/login?redirectTo=${encodeURIComponent(`/produto/${slug}/pedir`)}`);
  }

  const supabase = await createSupabaseServerClient();

  const { data: produto } = await supabase
    .from('produtos_publicos')
    .select('id, slug, titulo, preco, preco_promocional, preco_tipo, quantidade_stock, disponibilidade, faz_entrega, custo_entrega, tempo_entrega, permite_levantamento, company_id, empresa_nome, empresa_bairro, empresa_whatsapp, rua, referencia_localizacao')
    .eq('slug', slug)
    .maybeSingle();

  if (!produto) notFound();

  const { data: imagens } = await supabase
    .from('produto_imagens_publicas')
    .select('url, ordem')
    .eq('produto_id', produto.id)
    .order('ordem');

  const urls: string[] = [];
  for (const imagem of imagens ?? []) {
    const { data: assinada } = await supabase.storage.from('produtos').createSignedUrl(imagem.url, 60 * 60);
    if (assinada?.signedUrl) urls.push(assinada.signedUrl);
  }

  return (
    <MainLayout>
      <FazerPedidoForm produto={produto} slug={slug} userId={user.id} imagem={urls[0] ?? null} />
    </MainLayout>
  );
}

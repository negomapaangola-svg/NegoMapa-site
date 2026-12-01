import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import AdicionarProdutoForm from './AdicionarProdutoForm';

export const metadata = {
  title: 'Adicionar produto | NegóMapa',
  description: 'Publique um produto da sua empresa no NegóMapa.',
};

export default async function AdicionarProdutoPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?redirect=/empresa/painel/produtos/novo');
  }

  return <AdicionarProdutoForm />;
}

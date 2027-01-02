import { MainLayout } from '@/components/layout/MainLayout';
import { HomeHero } from '@/components/home/HomeHero';
import { HomeSearch } from '@/components/home/HomeSearch';
import { HomeAtalhos } from '@/components/home/HomeAtalhos';
import { HomeMobileNav } from '@/components/home/HomeMobileNav';
import { HomeCaminhos } from '@/components/home/HomeCaminhos';
import { HomeComoFunciona } from '@/components/home/HomeComoFunciona';
import { HomeConfianca } from '@/components/home/HomeConfianca';
import { HomeCtaFinal } from '@/components/home/HomeCtaFinal';
import { HomeStyles } from '@/components/home/HomeStyles';
import { HomeIntro } from '@/components/home/HomeIntro';
import { obterContextoUtilizador, eProfissionalAprovado, eEmpresaAprovada, type ContextoUtilizador } from '@/lib/permissoes';
import { obterContadoresHome } from '@/lib/home/contadores';

type CtaPublicar = { href: string; label: string } | null;

/** Ação de publicar conforme o papel (UX U16). Falha em silêncio para a versão de visitante. */
function ctaPublicarPara(contexto: ContextoUtilizador | null): CtaPublicar {
  if (contexto?.administrador) return null;
  if (contexto && (eProfissionalAprovado(contexto) || eEmpresaAprovada(contexto))) {
    return { href: '/cadastrar-servico', label: 'Publicar serviço' };
  }
  if (contexto?.autenticado) {
    return { href: '/cadastrar-profissional', label: 'Tornar-se profissional' };
  }
  return { href: '/registar?redirectTo=%2Fcadastrar-servico', label: 'Criar conta para publicar' };
}

export default async function Home() {
  const [contexto, contadores] = await Promise.all([
    obterContextoUtilizador().catch(() => null),
    obterContadoresHome().catch(() => undefined),
  ]);

  return (
    <MainLayout hideGlobalSearch>
      <HomeIntro />
      <div className="nm-home">
        <HomeStyles />
        <div className="nm-wrap">
          <HomeHero ctaPublicar={ctaPublicarPara(contexto)}>
            <HomeSearch />
            <HomeAtalhos categorias={[
              { id: 'beleza', nome: 'Beleza', slug: 'beleza' },
              { id: 'canalizacao', nome: 'Canalização', slug: 'canalizacao' },
              { id: 'construcoes', nome: 'Construções', slug: 'construcoes' },
            ]} />
          </HomeHero>
          <HomeCaminhos contadores={contadores} />
          <HomeComoFunciona />
          <HomeConfianca />
          <HomeCtaFinal />
        </div>
        <HomeMobileNav podePublicar={Boolean(contexto && (eProfissionalAprovado(contexto) || eEmpresaAprovada(contexto)))} />
      </div>
    </MainLayout>
  );
}

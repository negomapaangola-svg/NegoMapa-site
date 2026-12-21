import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { IMAGENS } from "@/lib/imagens";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatDate, truncate } from "@/lib/utils";
import { getUser } from "@/lib/auth";
import { getMediaAvaliacoes, getAvaliacoesPorAlvo, AlvoAvaliacao } from "@/lib/actions/avaliacoes";
import { Rating, RatingStarsOnly } from "@/components/avaliacoes/Rating";
import { ReviewForm } from "@/components/avaliacoes/ReviewForm";
import { ReportForm } from "@/components/denuncias/ReportForm";
import { AlvoDenuncia } from "@/lib/actions/denuncias";
import { CandidaturaForm } from "./_components/CandidaturaForm";
import { VagaTabs } from "./_components/VagaTabs";

interface Vaga {
  id: string;
  titulo: string;
  slug: string;
  descricao: string;
  requisitos: string | null;
  categoria: string;
  provincia: string;
  municipio: string | null;
  tipo_contrato: string | null;
  salario: string | null;
  estado: string;
  created_at: string;
  company: {
    id: string;
    name: string;
    slug: string;
    province: string | null;
  }[];
}

// Dados públicos da vaga. Sem whatsapp nem campos de moderação.
// Sem embed company:companies!company_id: a vista não tem relação inferida.
async function getVaga(slug: string): Promise<Vaga | null> {
  const supabase = await createSupabaseServerClient();

  const { data: vaga, error: vagaError } = await supabase
    .from("vagas_publicas")
    .select(
      `
      id,
      company_id,
      titulo,
      slug,
      descricao,
      requisitos,
      categoria,
      provincia,
      municipio,
      tipo_contrato,
      salario,
      estado,
      created_at
    `
    )
    .eq("slug", slug)
    .eq("estado", "aprovado")
    .maybeSingle();

  if (vagaError) {
    console.error("Erro ao carregar vaga pública:", vagaError.code);
    return null;
  }

  if (!vaga) {
    return null;
  }

  const { data: empresa, error: empresaError } = await supabase
    .from("empresas_publicas")
    .select("id, name, slug, province")
    .eq("id", vaga.company_id)
    .eq("is_approved", true)
    .maybeSingle();

  if (empresaError) {
    console.error("Erro ao carregar empresa da vaga:", empresaError.code);
    return null;
  }

  if (!empresa) {
    return null;
  }

  const { company_id, ...resto } = vaga;
  return { ...resto, company: [empresa] } as Vaga;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const vaga = await getVaga(slug);

  if (!vaga) {
    return {
      title: "Vaga não encontrada | NegóMapa",
      description: "A vaga solicitada não existe ou não está disponível.",
    };
  }

  return {
    title: `${vaga.titulo} | NegóMapa`,
    description: truncate(vaga.descricao, 150),
    openGraph: {
      title: `${vaga.titulo} | NegóMapa`,
      description: truncate(vaga.descricao, 150),
      type: "website",
    },
  };
}

export default async function VagaDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const vaga = await getVaga(slug);

  if (!vaga) {
    notFound();
  }

  const [user, media, avaliacoes] = await Promise.all([
    getUser(),
    getMediaAvaliacoes({ tipo: 'vaga', id: vaga.id }),
    getAvaliacoesPorAlvo({ tipo: 'vaga', id: vaga.id }),
  ]);

  const company = vaga.company[0];
  const publishedDate = formatDate(vaga.created_at);

  const alvo: AlvoAvaliacao = { tipo: 'vaga', id: vaga.id };
  const alvoDenuncia: AlvoDenuncia = { tipo: 'vaga', id: vaga.id };

  const reviewsContent = (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Rating media={media.media} total={media.total} size="lg" />
      </div>
      {avaliacoes.length > 0 ? (
        <div className="space-y-4">
          {avaliacoes.map((avaliacao) => (
            <Card key={avaliacao.id} variant="outlined" padding="md" className="border-card-border">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-lg font-bold text-orange-500 dark:bg-orange-900/30 dark:text-orange-400">
                  {avaliacao.user?.email?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-medium text-ink dark:text-cream">{avaliacao.user?.email?.split('@')[0] || 'Utilizador'}</p>
                    <div className="flex items-center gap-2">
                      <RatingStarsOnly media={avaliacao.nota} size="sm" />
                      <time className="text-xs text-neutral-500">{new Date(avaliacao.created_at).toLocaleDateString('pt-AO')}</time>
                    </div>
                  </div>
                  {avaliacao.comentario && <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-600 dark:text-neutral-400">{avaliacao.comentario}</p>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : <p className="py-5 text-center text-sm text-neutral-500 dark:text-cream-text/70">Ainda não existem avaliações.</p>}
      {user && <ReviewForm alvo={alvo} userId={user.id} />}
    </div>
  );

  return (
    <MainLayout hideGlobalSearch>
      <div className="min-h-screen bg-cream pb-8 dark:bg-navy-dark">
        <div className="mx-auto max-w-3xl px-4 pb-8 pt-4 sm:px-6">
          <Link href="/vagas" aria-label="Voltar às vagas" className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-full border border-card-border bg-white text-neutral-700 shadow-sm transition-colors hover:border-orange-400 hover:text-orange-600 dark:bg-neutral-800 dark:text-cream">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </Link>

          <section className="space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">{vaga.categoria}</span>
                {vaga.tipo_contrato && <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">{vaga.tipo_contrato}</span>}
              </div>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-ink dark:text-cream sm:text-4xl">{vaga.titulo}</h1>
              <div className="space-y-2 text-sm text-neutral-600 dark:text-cream-text/80">
                {company && <p><span className="font-semibold text-ink dark:text-cream">Empresa:</span> <Link href={`/empresa/${company.slug}`} className="font-medium text-orange-700 hover:underline dark:text-orange-400">{company.name}</Link></p>}
                <p><span className="font-semibold text-ink dark:text-cream">Localização:</span> {[vaga.provincia, vaga.municipio].filter(Boolean).join(', ') || company.province || 'Não indicada'}</p>
                <p><span className="font-semibold text-ink dark:text-cream">Publicada:</span> {publishedDate}</p>
              </div>
            </div>

            {vaga.salario && vaga.salario !== "A combinar" && (
              <div className="flex items-center gap-3 rounded-2xl border border-orange-100 bg-orange-50 px-4 py-4 dark:border-orange-900/40 dark:bg-orange-950/30">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm dark:bg-neutral-900 dark:text-orange-400" aria-hidden="true">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </span>
                <div><p className="text-xs font-medium text-neutral-500 dark:text-cream-text/70">Salário</p><p className="text-xl font-extrabold text-ink dark:text-cream">{vaga.salario}</p></div>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-card-border bg-white px-4 shadow-sm dark:bg-neutral-900 sm:px-6">
              <VagaTabs
                descricao={vaga.descricao}
                requisitos={vaga.requisitos}
                avaliacoes={reviewsContent}
                podeCandidatar={Boolean(user)}
                loginHref={`/login?redirectTo=${encodeURIComponent(`/vaga/${vaga.slug}`)}`}
                candidatura={user ? <CandidaturaForm vagaId={vaga.id} /> : <p className="text-sm text-neutral-600 dark:text-cream-text/80">Entre na sua conta para enviar a candidatura.</p>}
              />
            </div>

            {user && <div className="flex justify-end pb-2"><ReportForm alvo={alvoDenuncia} userId={user.id} triggerLabel="Denunciar esta vaga" /></div>}
          </section>
        </div>
      </div>
    </MainLayout>
  );
}
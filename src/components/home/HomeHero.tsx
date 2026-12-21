import Image from 'next/image';
import type { ReactNode } from 'react';
import Link from 'next/link';

interface HomeHeroProps {
  children?: ReactNode;
  /** Ação de publicar, adaptada ao papel do visitante (UX U16). Sem valor, não aparece. */
  ctaPublicar?: { href: string; label: string } | null;
}

export function HomeHero({ children, ctaPublicar }: HomeHeroProps) {
  return (
    <section className="nm-hero" aria-labelledby="hero-title">
      <div className="nm-hero-media">
        <Image
          src="/images/hero/hero-plataforma-clientes-profissionais.png"
          alt="Clientes e profissionais a ligarem-se através do NegóMapa"
          width={1200}
          height={900}
          priority
          sizes="(max-width: 640px) 100vw, 760px"
          className="nm-hero-image"
        />
      </div>
      <div className="nm-hero-content">
        <span className="nm-eyebrow">NegóMapa · Angola</span>
        <h1 id="hero-title">Encontre serviços, produtos e oportunidades em Angola.</h1>
        <p className="nm-lead">
          Pesquise serviços e produtos perto de si, descubra profissionais qualificados, empresas e vagas de emprego.
        </p>
        {children}
        {ctaPublicar && (
          <Link href={ctaPublicar.href} className="nm-hero-secondary">
            {ctaPublicar.label} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </section>
  );
}

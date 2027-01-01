import type { Metadata } from 'next';
import { MainLayout } from '@/components/layout/MainLayout';
import { SeletorProblemas } from './_components/SeletorProblemas';

export const metadata: Metadata = {
  title: 'Falar connosco | NegóMapa',
  description: 'Fale diretamente com a equipa da NegóMapa pelo WhatsApp.',
};

export default function FalarConnoscoPage() {
  return (
    <MainLayout>
      <section className="py-12 lg:py-16 bg-white dark:bg-navy-dark">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl md:text-3xl font-bold text-ink dark:text-cream">Falar connosco</h1>
          <p className="mt-3 text-neutral-600 dark:text-cream-text/80">
            Tem alguma dúvida sobre a plataforma ou precisa de ajuda? Escreva-nos diretamente pelo WhatsApp.
          </p>
          <div className="mt-8">
            <SeletorProblemas />
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

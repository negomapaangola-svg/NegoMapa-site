import Link from 'next/link';
import type { ContadoresHome } from '@/lib/home/contadores';

type ChaveContador = keyof ContadoresHome;

const caminhos: Array<{
  titulo: string;
  href: string;
  contador: ChaveContador;
}> = [
  { titulo: 'Empresas', href: '/empresas', contador: 'empresas' },
  { titulo: 'Profissionais', href: '/profissionais', contador: 'profissionais' },
  { titulo: 'Vagas', href: '/vagas', contador: 'vagas' },
  { titulo: 'Serviços', href: '/servicos', contador: 'servicos' },
  { titulo: 'Produtos', href: '/descobrir?tipo=produtos', contador: 'produtos' },
];

const formatarNumero = new Intl.NumberFormat('pt-PT');

export function HomeCaminhos({ contadores }: { contadores?: ContadoresHome }) {
  return (
    <section className="nm-sec" aria-labelledby="caminhos-title">
      <div className="nm-sec-head">
        <h2 id="caminhos-title">Explore o NegóMapa</h2>
      </div>
      <div className="nm-path-grid">
        {caminhos.map((caminho) => {
          const total = contadores?.[caminho.contador];
          return (
            <Link key={caminho.titulo} href={caminho.href} className="nm-path-card">
              <span className="nm-path-count" aria-label={typeof total === 'number' ? `${formatarNumero.format(total)} ${caminho.titulo.toLowerCase()}` : caminho.titulo}>
                {typeof total === 'number' ? formatarNumero.format(total) : '—'}
              </span>
              <h3>{caminho.titulo}</h3>
              <span className="nm-path-link">Explorar <span aria-hidden="true">→</span></span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

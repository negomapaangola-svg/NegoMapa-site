import Link from 'next/link';
import { EXEMPLOS_PESQUISA } from '@/lib/descobrir/params';

export interface CategoriaAtalho {
  id: string;
  nome: string;
  slug: string;
}

/**
 * Atalhos abaixo da pesquisa da home (UX U15: Pareto e Hick).
 * Mostra as 8 categorias mais usadas e exemplos de pesquisa, para que o visitante
 * perceba o que pode procurar antes de escrever. As categorias vêm da base de dados;
 * se falharem, mostram-se só os exemplos.
 */
export function HomeAtalhos({ categorias }: { categorias: ReadonlyArray<CategoriaAtalho> }) {
  const primeiras = categorias.slice(0, 8);
  return (
    <div className="nm-atalhos">
      {primeiras.length > 0 && (
        <nav aria-label="Categorias populares">
          <ul className="nm-atalho-lista">
            {primeiras.map((c) => (
              <li key={c.id}>
                <Link href={`/descobrir?categoria=${encodeURIComponent(c.slug)}`} className="nm-atalho">
                  {c.nome}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <p className="nm-atalhos-titulo">Experimente pesquisar:</p>
      <ul className="nm-atalho-lista" aria-label="Exemplos de pesquisa">
        {EXEMPLOS_PESQUISA.slice(0, 4).map((termo) => (
          <li key={termo}>
            <Link href={`/descobrir?q=${encodeURIComponent(termo)}`} className="nm-atalho nm-atalho-exemplo">
              {termo}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

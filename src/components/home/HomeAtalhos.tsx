import Image from 'next/image';
import Link from 'next/link';
import { EXEMPLOS_PESQUISA } from '@/lib/descobrir/params';
import { iconeCategoria } from '@/lib/imagens';

export interface CategoriaAtalho {
  id: string;
  nome: string;
  slug: string;
}

/** Ícone de cada exemplo de pesquisa (reutiliza os ícones de categoria existentes). */
const ICONE_EXEMPLO: Record<string, string> = {
  Electricista: '/images/categorias/electricidade.svg',
  Costureira: '/images/categorias/moda.svg',
  Mecânico: '/images/categorias/automovel.svg',
  Canalizador: '/images/categorias/canalizacao.svg',
  Pintor: '/images/categorias/pintura.svg',
  'Técnico de informática': '/images/categorias/tecnologia.svg',
}

const EXEMPLOS = EXEMPLOS_PESQUISA.slice(0, 4)

/**
 * Atalhos abaixo da pesquisa da home (UX U15). Só ícones visíveis, em filas de 4.
 * O nome fica disponível para leitores de ecrã e aparece ao passar o rato.
 */
export function HomeAtalhos({ categorias }: { categorias: ReadonlyArray<CategoriaAtalho> }) {
  const primeiras = categorias.slice(0, 8)
  return (
    <div className="nm-atalhos">
      {primeiras.length > 0 && (
        <nav aria-label="Categorias populares">
          <ul className="nm-atalho-lista">
            {primeiras.map((c) => (
              <li key={c.id}>
                <Link href={`/descobrir?categoria=${encodeURIComponent(c.slug)}`} className="nm-atalho" aria-label={c.nome} title={c.nome}>
                  <Image src={iconeCategoria(c.slug)} alt="" width={36} height={36} unoptimized />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <p className="nm-atalhos-titulo">Experimente pesquisar:</p>
      <ul className="nm-atalho-lista" aria-label="Exemplos de pesquisa">
        {EXEMPLOS.map((termo) => (
          <li key={termo}>
            <Link href={`/descobrir?q=${encodeURIComponent(termo)}`} className="nm-atalho" aria-label={termo} title={termo}>
              <Image src={ICONE_EXEMPLO[termo] ?? '/images/categorias/outros.svg'} alt="" width={36} height={36} unoptimized />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

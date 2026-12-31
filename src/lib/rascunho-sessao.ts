'use client';

import { useEffect, useRef, useState } from 'react';

const PREFIXO = 'negomapa:rascunho:';

/** Apaga o rascunho guardado com esta chave (chamar após envio bem-sucedido). */
export function limparRascunhoSessao(chave: string): void {
  try {
    window.sessionStorage.removeItem(PREFIXO + chave);
  } catch {
    /* sessionStorage indisponível */
  }
}

/**
 * Guarda no sessionStorage os valores de texto de um formulário controlado, para que um
 * cadastro interrompido (separador fechado, recarregamento, falha de rede) possa ser retomado.
 * Só o próprio separador vê estes dados; ficheiros não são guardados.
 *
 * - Restaura ao montar (depois da primeira pintura, para não causar diferenças de hidratação).
 * - Avisa antes de sair da página quando há dados por enviar.
 */
export function useRascunhoSessao<T extends object>(
  chave: string,
  valor: T,
  definir: (novo: T) => void,
  valorInicial: T,
) {
  const [restaurado, setRestaurado] = useState(false);
  const definirRef = useRef(definir);
  const valorInicialRef = useRef(valorInicial);

  useEffect(() => {
    definirRef.current = definir;
  }, [definir]);

  // Restaurar depois da primeira pintura (evita escrever estado de forma síncrona no efeito).
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const bruto = window.sessionStorage.getItem(PREFIXO + chave);
        if (bruto) {
          const guardado = JSON.parse(bruto) as Partial<T>;
          definirRef.current({ ...valorInicialRef.current, ...guardado });
        }
      } catch {
        /* rascunho corrompido: ignorar */
      }
      setRestaurado(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, [chave]);

  // Guardar a cada alteração, só depois de restaurar.
  useEffect(() => {
    if (!restaurado) return;
    try {
      window.sessionStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
    } catch {
      /* sem espaço: o formulário continua a funcionar */
    }
  }, [valor, chave, restaurado]);

  // Avisar antes de sair com dados por enviar.
  const sujo = JSON.stringify(valor) !== JSON.stringify(valorInicial);
  useEffect(() => {
    if (!restaurado || !sujo) return;
    const aviso = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [restaurado, sujo]);
}

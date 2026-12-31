'use client';

import { useEffect, useRef, type FormHTMLAttributes, type ReactNode } from 'react';
import { limparRascunhoSessao } from '@/lib/rascunho-sessao';

const PREFIXO = 'negomapa:rascunho:';
type Valores = Record<string, string[]>;

/** Campos que nunca são guardados: ficheiros, palavras-passe e campos ocultos (ex.: id da empresa). */
function ehCampoGuardavel(el: Element): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return false;
  if (!el.name) return false;
  if (el instanceof HTMLInputElement && ['file', 'password', 'hidden', 'submit', 'button', 'reset'].includes(el.type)) return false;
  return true;
}

/**
 * Formulário com ação de servidor que guarda no sessionStorage os valores de texto enquanto
 * o utilizador preenche. Ao voltar a abrir a página, os campos são restaurados.
 * O rascunho só é apagado por limparRascunhoSessao (na página de sucesso), porque uma falha
 * do servidor não deve fazer perder o que já foi escrito.
 */
export function FormularioRascunho({
  chave,
  action,
  children,
  ...resto
}: {
  chave: string;
  action: (form: FormData) => void | Promise<void>;
  children: ReactNode;
} & Omit<FormHTMLAttributes<HTMLFormElement>, 'action' | 'children'>) {
  const formRef = useRef<HTMLFormElement>(null);
  const sujoRef = useRef(false);

  function guardar() {
    const form = formRef.current;
    if (!form) return;
    const valores: Valores = {};
    Array.from(form.elements).forEach((el) => {
      if (!ehCampoGuardavel(el)) return;
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
        if (!el.checked) return;
        (valores[el.name] ??= []).push(el.value);
      } else {
        (valores[el.name] ??= []).push(el.value);
      }
    });
    sujoRef.current = Object.values(valores).some((lista) => lista.some((v) => v !== ''));
    try {
      window.sessionStorage.setItem(PREFIXO + chave, JSON.stringify(valores));
    } catch {
      /* sem espaço: o formulário continua a funcionar */
    }
  }

  // Restaurar depois da primeira pintura, como no hook de rascunho.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const form = formRef.current;
      if (!form) return;
      let valores: Valores = {};
      try {
        const bruto = window.sessionStorage.getItem(PREFIXO + chave);
        if (bruto) valores = JSON.parse(bruto) as Valores;
      } catch {
        return;
      }
      Array.from(form.elements).forEach((el) => {
        if (!ehCampoGuardavel(el)) return;
        const guardados = valores[el.name];
        if (!guardados) return;
        if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
          el.checked = guardados.includes(el.value);
        } else {
          el.value = guardados[0] ?? '';
        }
      });
      sujoRef.current = Object.values(valores).some((lista) => lista.some((v) => v !== ''));
    }, 0);
    return () => window.clearTimeout(id);
  }, [chave]);

  // Avisar antes de sair com dados por enviar.
  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => {
      if (!sujoRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, []);

  return (
    <form
      ref={formRef}
      action={action}
      onInput={guardar}
      onChange={guardar}
      {...resto}
    >
      {children}
    </form>
  );
}

begin;

-- Reversão de 20261217150000: remove o limite anónimo e o caso 'upload'.
-- Repõe a função de 20261217140000 (sem 'upload').

drop function if exists negomapa_private.registar_evento_anonimo(text, text, int, interval);

create or replace function public.registar_evento_limite(p_acao text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utilizador uuid := auth.uid();
  v_maximo int;
  v_total int;
begin
  if v_utilizador is null then
    return false;
  end if;

  v_maximo := case p_acao
    when 'pedido_produto' then 10
    when 'pedido_servico' then 10
    else null
  end;
  if v_maximo is null then
    raise exception 'Ação de limite desconhecida';
  end if;

  select count(*) into v_total
    from negomapa_private.limite_eventos
   where acao = p_acao
     and utilizador_id = v_utilizador
     and criado_em > now() - interval '1 hour';

  if v_total >= v_maximo then
    return false;
  end if;

  insert into negomapa_private.limite_eventos (acao, utilizador_id)
  values (p_acao, v_utilizador);

  delete from negomapa_private.limite_eventos
   where criado_em < now() - interval '2 days';

  return true;
end
$$;

delete from negomapa_private.limite_eventos where utilizador_id is null;
alter table negomapa_private.limite_eventos drop constraint if exists limite_eventos_identidade_chk;
drop index if exists negomapa_private.limite_eventos_acao_chave_tempo_idx;
alter table negomapa_private.limite_eventos drop column if exists chave;
alter table negomapa_private.limite_eventos alter column utilizador_id set not null;

commit;

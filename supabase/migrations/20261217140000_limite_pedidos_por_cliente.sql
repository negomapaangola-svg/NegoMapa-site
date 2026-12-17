begin;

-- T4 (auditoria 17/12/2026): limite de pedidos por cliente.
-- Máximo de 10 pedidos por hora, por cliente, para pedido_produto e pedido_servico.
-- Os limites estão fixos dentro da função: o cliente não pode pedir um limite maior.
-- A tabela fica sem acesso directo para anon e authenticated; só a função a escreve.

create table if not exists negomapa_private.limite_eventos (
  id bigint generated always as identity primary key,
  acao text not null,
  utilizador_id uuid not null,
  criado_em timestamptz not null default now()
);

create index if not exists limite_eventos_acao_utilizador_tempo_idx
  on negomapa_private.limite_eventos (acao, utilizador_id, criado_em);

alter table negomapa_private.limite_eventos enable row level security;
revoke all on table negomapa_private.limite_eventos from public, anon, authenticated;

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

revoke all on function public.registar_evento_limite(text) from public, anon;
grant execute on function public.registar_evento_limite(text) to authenticated;

commit;

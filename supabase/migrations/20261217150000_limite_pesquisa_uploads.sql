begin;

-- T4 (auditoria 17/12/2026): limite para pesquisa anónima (por IP) e para uploads (por utilizador).
-- 1. A tabela de eventos aceita uma chave de IP (hash) quando não há sessão.
-- 2. registar_evento_limite passa a cobrir 'upload' (60 por hora por utilizador).
-- 3. registar_evento_anonimo só pode ser chamada com a chave de serviço (servidor).

alter table negomapa_private.limite_eventos alter column utilizador_id drop not null;
alter table negomapa_private.limite_eventos add column if not exists chave text;

create index if not exists limite_eventos_acao_chave_tempo_idx
  on negomapa_private.limite_eventos (acao, chave, criado_em);

alter table negomapa_private.limite_eventos
  add constraint limite_eventos_identidade_chk check (utilizador_id is not null or chave is not null);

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
    when 'upload' then 60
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

create or replace function negomapa_private.registar_evento_anonimo(
  p_acao text,
  p_chave text,
  p_maximo int,
  p_janela interval
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
begin
  if p_chave is null or p_maximo is null or p_maximo < 1 or p_janela is null then
    return false;
  end if;

  select count(*) into v_total
    from negomapa_private.limite_eventos
   where acao = p_acao
     and chave = p_chave
     and criado_em > now() - p_janela;

  if v_total >= p_maximo then
    return false;
  end if;

  insert into negomapa_private.limite_eventos (acao, chave)
  values (p_acao, p_chave);

  delete from negomapa_private.limite_eventos
   where criado_em < now() - interval '2 days';

  return true;
end
$$;

revoke all on function negomapa_private.registar_evento_anonimo(text, text, int, interval) from public, anon, authenticated;
grant execute on function negomapa_private.registar_evento_anonimo(text, text, int, interval) to service_role;

commit;

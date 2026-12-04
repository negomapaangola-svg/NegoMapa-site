-- Testes funcionais e de privilégios de 20261201 (Postgres local descartável).
-- Ordem: 00_esquema_minimo_simulado.sql -> migração 20261201 -> este ficheiro.
-- NUNCA executar em produção.
\set ON_ERROR_STOP 0
\pset footer off
insert into public.profiles(id) values
 ('aaaaaaaa-0000-0000-0000-000000000001'),('aaaaaaaa-0000-0000-0000-000000000002'),
 ('aaaaaaaa-0000-0000-0000-000000000003'),('aaaaaaaa-0000-0000-0000-000000000004');
insert into public.profiles(id, account_type) values ('aaaaaaaa-0000-0000-0000-000000000005','profissional');
insert into public.admin_users values ('aaaaaaaa-0000-0000-0000-000000000009');
create temp table resultados(teste text, esperado text, obtido text);
grant all on resultados to authenticated;
create or replace function pg_temp.t(nome text, uid text, dados jsonb, esperado text) returns void language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid,''), true);
  begin
    perform public.create_company_profile_and_request(dados); r := 'OK';
  exception when others then r := sqlstate || ' ' || sqlerrm; end;
  insert into resultados values (nome, esperado, r);
end $$;
grant execute on all functions in schema pg_temp to authenticated;
set role authenticated;
select pg_temp.t('T01 fluxo V2 completo (2 categorias, sim, tipo doc)','aaaaaaaa-0000-0000-0000-000000000001',
 '{"name":"Alfa Lda","slug":"alfa-lda","estado_legalizacao":"sim","tipo_documento_legalizacao":"Alvará","categorias":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222"]}','OK');
select pg_temp.t('T02 fluxo legado sem categorias (legalizada)','aaaaaaaa-0000-0000-0000-000000000002',
 '{"name":"Beta Lda","slug":"beta-lda","estado_legalizacao":"legalizada"}','OK');
select pg_temp.t('T03 estado ainda_nao + categorias vazias','aaaaaaaa-0000-0000-0000-000000000003',
 '{"name":"Gama","slug":"gama","estado_legalizacao":"ainda_nao","categorias":[]}','OK');
select pg_temp.t('T04 categorias duplicadas','aaaaaaaa-0000-0000-0000-000000000004',
 '{"name":"Delta","slug":"delta","categorias":["11111111-1111-1111-1111-111111111111","11111111-1111-1111-1111-111111111111"]}','22023');
select pg_temp.t('T05 categoria inactiva','aaaaaaaa-0000-0000-0000-000000000004',
 '{"name":"Delta","slug":"delta","categorias":["33333333-3333-3333-3333-333333333333"]}','22023');
select pg_temp.t('T06 UUID inválido','aaaaaaaa-0000-0000-0000-000000000004',
 '{"name":"Delta","slug":"delta","categorias":["abc"]}','22023');
select pg_temp.t('T07 categorias não é array','aaaaaaaa-0000-0000-0000-000000000004',
 '{"name":"Delta","slug":"delta","categorias":"11111111-1111-1111-1111-111111111111"}','22023');
select pg_temp.t('T08 mais de 20 categorias','aaaaaaaa-0000-0000-0000-000000000004',
 jsonb_build_object('name','Delta','slug','delta','categorias',(select jsonb_agg(gen_random_uuid()) from generate_series(1,21))),'22023');
select pg_temp.t('T09 estado de legalização inválido','aaaaaaaa-0000-0000-0000-000000000004',
 '{"name":"Delta","slug":"delta","estado_legalizacao":"talvez"}','22023');
select pg_temp.t('T10 tipo de documento > 80 caracteres','aaaaaaaa-0000-0000-0000-000000000004',
 jsonb_build_object('name','Delta','slug','delta','tipo_documento_legalizacao',repeat('x',81)),'22023');
select pg_temp.t('T11 campo não permitido (is_approved)','aaaaaaaa-0000-0000-0000-000000000004',
 '{"name":"Delta","slug":"delta","is_approved":true}','22023');
select pg_temp.t('T12 segunda empresa para a mesma conta','aaaaaaaa-0000-0000-0000-000000000001',
 '{"name":"Alfa 2","slug":"alfa-2"}','23505');
select pg_temp.t('T13 conta não cliente (profissional)','aaaaaaaa-0000-0000-0000-000000000005',
 '{"name":"Épsilon","slug":"epsilon"}','22023');
select pg_temp.t('T14 conta administrativa','aaaaaaaa-0000-0000-0000-000000000009',
 '{"name":"Admin","slug":"admin"}','42501');
select pg_temp.t('T15 sem sessão',null,'{"name":"Anon","slug":"anon"}','42501');
reset role;
-- Atomicidade: T04-T10 não podem ter deixado empresa para a conta 4.
insert into resultados select 'T16 atomicidade (sem empresa órfã da conta 4)','0', count(*)::text from public.companies where user_id='aaaaaaaa-0000-0000-0000-000000000004';
insert into resultados select 'T17 categorias gravadas para Alfa','2', count(*)::text from public.company_categories cc join public.companies c on c.id=cc.company_id where c.slug='alfa-lda';
insert into resultados select 'T18 tipo_documento gravado','Alvará', tipo_documento_legalizacao from public.companies where slug='alfa-lda';
insert into resultados select 'T19 is_approved forçado a false','false', bool_or(is_approved)::text from public.companies where user_id is not null;
insert into resultados select 'T20 pedidos de mudança criados','3', count(*)::text from public.account_type_change_requests;
-- CHECK NOT VALID: legado mantém-se, novos valores inválidos são rejeitados.
do $$ begin update public.companies set estado_legalizacao='invalido' where slug='beta-lda'; insert into resultados values ('T21 CHECK rejeita UPDATE inválido','23514','OK'); exception when others then insert into resultados values ('T21 CHECK rejeita UPDATE inválido','23514',sqlstate); end $$;
insert into resultados select 'T22 CHECK não valida legado (NOT VALID)','false', convalidated::text from pg_constraint where conname='companies_estado_legalizacao_onboarding_check';
-- Privilégios
insert into resultados select 'T23 anon sem EXECUTE na RPC','false', has_function_privilege('anon','public.create_company_profile_and_request(jsonb)','execute')::text;
insert into resultados select 'T24 authenticated com EXECUTE na RPC','true', has_function_privilege('authenticated','public.create_company_profile_and_request(jsonb)','execute')::text;
insert into resultados select 'T25 RLS activa em company_categories','true', relrowsecurity::text from pg_class where oid='public.company_categories'::regclass;
insert into resultados select 'T26 políticas em company_categories','0', count(*)::text from pg_policies where tablename='company_categories';
insert into resultados select 'T27 authenticated lê tipo_documento (grant de tabela actual)','(informativo)', has_column_privilege('authenticated','public.companies','tipo_documento_legalizacao','select')::text;
insert into resultados select 'T28 search_path da RPC vazio','search_path=""', array_to_string(proconfig,',') from pg_proc where proname='create_company_profile_and_request';
insert into resultados select 'T29 FK categoria on delete restrict','r', confdeltype::text from pg_constraint where conrelid='public.company_categories'::regclass and confrelid='public.categorias'::regclass;
insert into resultados select 'T30 FK empresa on delete cascade','c', confdeltype::text from pg_constraint where conrelid='public.company_categories'::regclass and confrelid='public.companies'::regclass;
\pset format unaligned
\pset fieldsep '|'
select teste, esperado, obtido, case when obtido like esperado||'%' or esperado='(informativo)' then 'PASSOU' else 'FALHOU' end as resultado from resultados order by teste;

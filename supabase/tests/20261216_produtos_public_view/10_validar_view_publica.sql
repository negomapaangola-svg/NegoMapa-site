\set ON_ERROR_STOP on

INSERT INTO public.profiles (id, is_active) VALUES
  ('10000000-0000-0000-0000-000000000001', true),
  ('20000000-0000-0000-0000-000000000002', false),
  ('30000000-0000-0000-0000-000000000003', true),
  ('40000000-0000-0000-0000-000000000004', true);

INSERT INTO public.companies
  (id, user_id, name, is_approved, estado, bairro, whatsapp, horario_atendimento, rua, referencia_localizacao)
VALUES
  ('50000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','Loja activa',true,'aprovado','Maianga','923000001','08:00-17:00','Rua privada 1','Referência privada 1'),
  ('60000000-0000-0000-0000-000000000006','20000000-0000-0000-0000-000000000002','Conta inactiva',true,'aprovado','Ingombota','923000002','08:00-17:00','Rua privada 2','Referência privada 2'),
  ('70000000-0000-0000-0000-000000000007','30000000-0000-0000-0000-000000000003','Não aprovada',false,'aprovado','Viana','923000003','08:00-17:00','Rua privada 3','Referência privada 3'),
  ('80000000-0000-0000-0000-000000000008','40000000-0000-0000-0000-000000000004','Estado pendente',true,'pendente','Cazenga','923000004','08:00-17:00','Rua privada 4','Referência privada 4');

INSERT INTO public.produtos
  (id,categoria_id,titulo,slug,descricao,preco,preco_tipo,estado_produto,entrega,provincia,municipio,disponibilidade,company_id,estado_aprovacao,ponto_referencia)
VALUES
  ('90000000-0000-0000-0000-000000000009','a0000000-0000-0000-0000-000000000001','Produto visível','produto-visivel','Descrição',1000,'fixo','novo','gratuita','Luanda','Luanda','disponivel_hoje','50000000-0000-0000-0000-000000000005','aprovado','Ponto privado'),
  ('a1000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','Conta inactiva','produto-inactivo','Descrição',1000,'fixo','novo','gratuita','Luanda','Luanda','disponivel_hoje','60000000-0000-0000-0000-000000000006','aprovado','Ponto privado'),
  ('a2000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','Empresa não aprovada','produto-nao-aprovado','Descrição',1000,'fixo','novo','gratuita','Luanda','Luanda','disponivel_hoje','70000000-0000-0000-0000-000000000007','aprovado','Ponto privado'),
  ('a3000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','Empresa pendente','produto-pendente','Descrição',1000,'fixo','novo','gratuita','Luanda','Luanda','disponivel_hoje','80000000-0000-0000-0000-000000000008','aprovado','Ponto privado'),
  ('a4000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','Produto não aprovado','produto-rejeitado','Descrição',1000,'fixo','novo','gratuita','Luanda','Luanda','disponivel_hoje','50000000-0000-0000-0000-000000000005','rejeitado','Ponto privado');

DO $privileges$
BEGIN
  IF NOT has_column_privilege('negomapa_public_view_owner','public.companies','is_approved','SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner','public.companies','estado','SELECT')
     OR NOT has_function_privilege('negomapa_public_view_owner','negomapa_private.is_account_active(uuid)','EXECUTE')
     OR NOT has_schema_privilege('negomapa_public_view_owner','negomapa_private','USAGE') THEN
    RAISE EXCEPTION 'O owner não recebeu os privilégios exigidos pelas policies RLS.';
  END IF;

  IF has_column_privilege('negomapa_public_view_owner','public.companies','rua','SELECT')
     OR has_column_privilege('negomapa_public_view_owner','public.companies','referencia_localizacao','SELECT')
     OR has_column_privilege('negomapa_public_view_owner','public.produtos','ponto_referencia','SELECT') THEN
    RAISE EXCEPTION 'O owner recebeu acesso a campos privados de localização.';
  END IF;

  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema='public' AND table_name='produtos_publicos') <> 25 THEN
    RAISE EXCEPTION 'A view pública devia ter exactamente 25 colunas.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='produtos_publicos'
      AND column_name IN ('rua','referencia_localizacao','ponto_referencia')
  ) THEN
    RAISE EXCEPTION 'A view pública expõe campos privados de localização.';
  END IF;

  IF has_table_privilege('anon','public.produtos','SELECT')
     OR has_table_privilege('anon','public.companies','SELECT') THEN
    RAISE EXCEPTION 'O papel anon recebeu acesso directo às tabelas-base.';
  END IF;
END
$privileges$;

SET ROLE anon;
DO $visibility$
DECLARE
  v_count integer;
  v_slug text;
BEGIN
  SELECT count(*), min(slug) INTO v_count, v_slug FROM public.produtos_publicos;
  IF v_count <> 1 OR v_slug <> 'produto-visivel' THEN
    RAISE EXCEPTION 'A view pública não isolou correctamente produtos aprovados e contas activas: count=%, slug=%',v_count,v_slug;
  END IF;
END
$visibility$;
RESET ROLE;

SELECT 'PASS: SECURITY INVOKER, RLS, privilégios mínimos e ocultação de localização privada' AS resultado;

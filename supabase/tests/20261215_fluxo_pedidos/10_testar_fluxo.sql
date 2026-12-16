\set ON_ERROR_STOP on

INSERT INTO public.profiles (id, account_type, is_active) VALUES
  ('10000000-0000-0000-0000-000000000001','cliente',true),
  ('20000000-0000-0000-0000-000000000002','empresa',true),
  ('30000000-0000-0000-0000-000000000003','empresa',true);

INSERT INTO public.companies (id,user_id,is_approved,estado) VALUES
  ('40000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000002',true,'aprovado'),
  ('50000000-0000-0000-0000-000000000005','30000000-0000-0000-0000-000000000003',true,'aprovado');

INSERT INTO public.produtos (id,company_id,preco,preco_promocional,quantidade_stock,disponibilidade,faz_entrega,custo_entrega,bairros_entrega,permite_levantamento,estado_aprovacao)
VALUES ('60000000-0000-0000-0000-000000000006','40000000-0000-0000-0000-000000000004',1500,1000,5,'disponivel_hoje',true,500,ARRAY['Maianga','Ingombota'],true,'aprovado');
INSERT INTO public.produto_imagens (produto_id,url)
VALUES ('60000000-0000-0000-0000-000000000006','40000000-0000-0000-0000-000000000004/60000000-0000-0000-0000-000000000006/teste.jpg');

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
SET ROLE authenticated;
SELECT public.publicar_produto_imediatamente('60000000-0000-0000-0000-000000000006');
RESET ROLE;

DO $publish$
BEGIN
  IF (SELECT estado_aprovacao FROM public.produtos WHERE id='60000000-0000-0000-0000-000000000006') <> 'aprovado' THEN
    RAISE EXCEPTION 'Empresa aprovada não conseguiu publicar produto com imagem.';
  END IF;
END $publish$;

-- Regressão: uma conta empresarial que também tem privilégio administrativo
-- não passa pelo ramo que força "pendente" no trigger. A acção deve defini-lo
-- explicitamente, em vez de herdar o default histórico "aprovado".
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $admin$ SELECT true $admin$;

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
INSERT INTO public.produtos (
  id, company_id, preco, quantidade_stock, disponibilidade,
  estado_aprovacao, criado_por
) VALUES (
  '60000000-0000-0000-0000-000000000007',
  '40000000-0000-0000-0000-000000000004',
  2500, 3, 'disponivel_hoje', 'pendente',
  '20000000-0000-0000-0000-000000000002'
);
INSERT INTO public.produto_imagens (produto_id,url)
VALUES ('60000000-0000-0000-0000-000000000007','40000000-0000-0000-0000-000000000004/60000000-0000-0000-0000-000000000007/teste.jpg');
DO $legacy_trigger_removed$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_produto_aprovar_apos_primeira_imagem' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'O trigger legado de aprovação automática ainda está activo.';
  END IF;
  IF (SELECT estado_aprovacao FROM public.produtos WHERE id='60000000-0000-0000-0000-000000000007') <> 'pendente' THEN
    RAISE EXCEPTION 'Anexar a imagem não deve aprovar o produto automaticamente.';
  END IF;
END $legacy_trigger_removed$;
SET ROLE authenticated;
SELECT public.publicar_produto_imediatamente('60000000-0000-0000-0000-000000000007');
RESET ROLE;
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $admin$ SELECT false $admin$;
DO $admin_company_publish$
BEGIN
  IF (SELECT estado_aprovacao FROM public.produtos WHERE id='60000000-0000-0000-0000-000000000007') <> 'aprovado' THEN
    RAISE EXCEPTION 'A conta empresarial com privilégio administrativo não publicou o produto pendente.';
  END IF;
END $admin_company_publish$;

-- Uma segunda empresa não pode publicar produto que não lhe pertence.
SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',false);
SET ROLE authenticated;
DO $unauthorized_publish$
BEGIN
  BEGIN
    PERFORM public.publicar_produto_imediatamente('60000000-0000-0000-0000-000000000006');
    RAISE EXCEPTION 'Uma empresa diferente conseguiu publicar o produto alheio.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $unauthorized_publish$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
SET ROLE authenticated;
INSERT INTO public.pedidos_produto (
  produto_id, empresa_id, cliente_id, nome_cliente, telefone, quantidade,
  modo_recebimento, endereco, bairro, preferencia_pagamento,
  subtotal, taxa_entrega, total, estado
) VALUES (
  '60000000-0000-0000-0000-000000000006',
  '50000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000001',
  'Cliente Teste','923000000',2,'entrega','Rua Teste','Maianga',
  'cash',1,0,1,'entregue'
);
RESET ROLE;

DO $$
DECLARE r public.pedidos_produto%ROWTYPE;
BEGIN
  SELECT * INTO STRICT r FROM public.pedidos_produto
  WHERE cliente_id = '10000000-0000-0000-0000-000000000001';
  IF r.empresa_id <> '40000000-0000-0000-0000-000000000004'
     OR r.subtotal <> 2000 OR r.taxa_entrega <> 500 OR r.total <> 2500
     OR r.estado <> 'enviado' THEN
    RAISE EXCEPTION 'O trigger não recalculou empresa, valores e estado inicial: %', row_to_json(r);
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
SET ROLE authenticated;
UPDATE public.pedidos_produto SET estado = 'aceite'
WHERE cliente_id = '10000000-0000-0000-0000-000000000001';
DO $$
BEGIN
  BEGIN
    UPDATE public.pedidos_produto SET total = 1
    WHERE cliente_id = '10000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'A alteração do total devia ser bloqueada.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.pedidos_produto SET estado = 'entregue'
    WHERE cliente_id = '10000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'A transição directa para entregue devia ser bloqueada.';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;
RESET ROLE;

DO $$
DECLARE v_stock integer; v_estado text;
BEGIN
  SELECT quantidade_stock INTO v_stock FROM public.produtos
  WHERE id = '60000000-0000-0000-0000-000000000006';
  SELECT estado INTO v_estado FROM public.pedidos_produto
  WHERE cliente_id = '10000000-0000-0000-0000-000000000001';
  IF v_stock <> 3 OR v_estado <> 'aceite' THEN
    RAISE EXCEPTION 'Aceitação não actualizou stock/estado correctamente: stock=%, estado=%',v_stock,v_estado;
  END IF;
END $$;

-- Cancelar um pedido aceite repõe o stock reservado.
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
SET ROLE authenticated;
UPDATE public.pedidos_produto SET estado = 'cancelado'
WHERE cliente_id = '10000000-0000-0000-0000-000000000001'
  AND estado = 'aceite';
RESET ROLE;

DO $cancelamento$
BEGIN
  IF (SELECT quantidade_stock FROM public.produtos WHERE id='60000000-0000-0000-0000-000000000006') <> 5 THEN
    RAISE EXCEPTION 'O cancelamento não repôs o stock reservado.';
  END IF;
END $cancelamento$;

-- Produtos por encomenda aceitam pedidos sem stock imediato e não decrementam stock.
UPDATE public.produtos
SET quantidade_stock = 0, disponibilidade = 'por_encomenda'
WHERE id = '60000000-0000-0000-0000-000000000006';

SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
SET ROLE authenticated;
INSERT INTO public.pedidos_produto (
  produto_id, empresa_id, cliente_id, nome_cliente, telefone, quantidade,
  modo_recebimento, endereco, bairro, preferencia_pagamento
) VALUES (
  '60000000-0000-0000-0000-000000000006',
  '50000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000001',
  'Cliente Encomenda','923000000',1,'entrega','Rua Encomenda','Maianga','cash'
);
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
SET ROLE authenticated;
UPDATE public.pedidos_produto SET estado = 'aceite'
WHERE cliente_id = '10000000-0000-0000-0000-000000000001'
  AND estado = 'enviado';
UPDATE public.pedidos_produto SET estado = 'a_preparar'
WHERE cliente_id = '10000000-0000-0000-0000-000000000001'
  AND estado = 'aceite';
DO $delivery_only$
BEGIN
  BEGIN
    UPDATE public.pedidos_produto SET estado = 'pronto'
    WHERE cliente_id = '10000000-0000-0000-0000-000000000001'
      AND estado = 'a_preparar';
    RAISE EXCEPTION 'Pedido com entrega não devia passar para pronto para levantamento.';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $delivery_only$;
UPDATE public.pedidos_produto SET estado = 'a_caminho'
WHERE cliente_id = '10000000-0000-0000-0000-000000000001'
  AND estado = 'a_preparar';
UPDATE public.pedidos_produto SET estado = 'entregue'
WHERE cliente_id = '10000000-0000-0000-0000-000000000001'
  AND estado = 'a_caminho';
RESET ROLE;

DO $made_to_order$
BEGIN
  IF (SELECT quantidade_stock FROM public.produtos WHERE id='60000000-0000-0000-0000-000000000006') <> 0 THEN
    RAISE EXCEPTION 'Pedido por encomenda não devia alterar o stock imediato.';
  END IF;
END $made_to_order$;

-- A morada exacta só é devolvida ao cliente depois de a loja aceitar levantamento.
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
SET ROLE authenticated;
INSERT INTO public.pedidos_produto (
  produto_id, empresa_id, cliente_id, nome_cliente, telefone, quantidade,
  modo_recebimento, preferencia_pagamento
) VALUES (
  '60000000-0000-0000-0000-000000000006',
  '50000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000001',
  'Cliente Levantamento','923000000',1,'levantamento','cash'
);

DO $hidden_address$
BEGIN
  BEGIN
    PERFORM * FROM public.obter_localizacao_levantamento_pedido(
      (SELECT id FROM public.pedidos_produto WHERE cliente_id='10000000-0000-0000-0000-000000000001' AND modo_recebimento='levantamento' ORDER BY criado_em DESC LIMIT 1)
    );
    RAISE EXCEPTION 'A morada foi exposta antes da aceitação.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $hidden_address$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
SET ROLE authenticated;
UPDATE public.pedidos_produto SET estado = 'aceite'
WHERE cliente_id='10000000-0000-0000-0000-000000000001' AND modo_recebimento='levantamento';
UPDATE public.pedidos_produto SET estado = 'a_preparar'
WHERE cliente_id='10000000-0000-0000-0000-000000000001' AND modo_recebimento='levantamento';
UPDATE public.pedidos_produto SET estado = 'pronto'
WHERE cliente_id='10000000-0000-0000-0000-000000000001' AND modo_recebimento='levantamento';
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
SET ROLE authenticated;
DO $visible_address$
DECLARE v_rua text; v_ref text;
BEGIN
  SELECT rua, referencia INTO v_rua, v_ref
  FROM public.obter_localizacao_levantamento_pedido(
    (SELECT id FROM public.pedidos_produto WHERE cliente_id='10000000-0000-0000-0000-000000000001' AND modo_recebimento='levantamento' ORDER BY criado_em DESC LIMIT 1)
  );
  IF v_rua <> 'Rua da Loja' OR v_ref <> 'Próximo ao mercado' THEN
    RAISE EXCEPTION 'A morada não foi devolvida correctamente após a aceitação.';
  END IF;
END $visible_address$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',false);
SET ROLE authenticated;
DO $private_address$
BEGIN
  BEGIN
    PERFORM * FROM public.obter_localizacao_levantamento_pedido(
      (SELECT id FROM public.pedidos_produto WHERE cliente_id='10000000-0000-0000-0000-000000000001' AND modo_recebimento='levantamento' ORDER BY criado_em DESC LIMIT 1)
    );
    RAISE EXCEPTION 'Um terceiro utilizador obteve a morada privada.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $private_address$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',false);
SET ROLE authenticated;
DO $isolation$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.pedidos_produto
  WHERE cliente_id = '10000000-0000-0000-0000-000000000001';
  IF n <> 0 THEN RAISE EXCEPTION 'Um terceiro utilizador conseguiu ler pedido alheio.'; END IF;
END $isolation$;
RESET ROLE;

SELECT 'PASS: totais autoritativos, empresa derivada, estado inicial, transições, stock e isolamento RLS' AS resultado;

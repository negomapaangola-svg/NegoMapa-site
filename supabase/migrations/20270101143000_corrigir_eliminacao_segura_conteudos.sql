-- Corrige a eliminação de conteúdos, preservando pedidos e histórico de terceiros.
-- A eliminação de vagas permanece proibida: devem ser encerradas, não apagadas.

BEGIN;

-- Pedidos empresariais de serviço são snapshots históricos. Desvinculam-se,
-- em vez de serem apagados em cascata quando o serviço ou a empresa desaparece.
ALTER TABLE public.pedidos_servico_empresa
  ALTER COLUMN servico_id DROP NOT NULL,
  ALTER COLUMN empresa_id DROP NOT NULL;

ALTER TABLE public.pedidos_servico_empresa
  DROP CONSTRAINT IF EXISTS pedidos_servico_empresa_servico_id_fkey,
  ADD CONSTRAINT pedidos_servico_empresa_servico_id_fkey
    FOREIGN KEY (servico_id) REFERENCES public.servicos(id) ON DELETE SET NULL,
  DROP CONSTRAINT IF EXISTS pedidos_servico_empresa_empresa_id_fkey,
  ADD CONSTRAINT pedidos_servico_empresa_empresa_id_fkey
    FOREIGN KEY (empresa_id) REFERENCES public.companies(id) ON DELETE SET NULL;

-- Eliminação de conteúdo pelo proprietário da empresa.
-- A RPC valida a propriedade no servidor e devolve os caminhos de Storage
-- para que a aplicação os remova depois do commit PostgreSQL.
CREATE OR REPLACE FUNCTION public.eliminar_conteudo_empresa(
  p_tipo text,
  p_conteudo_id uuid,
  p_company_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_owner uuid;
  v_objects jsonb := '[]'::jsonb;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'SESSAO_INVALIDA' USING ERRCODE = '42501';
  END IF;

  SELECT c.user_id INTO v_owner
  FROM public.companies c
  WHERE c.id = p_company_id
  FOR UPDATE;

  IF NOT FOUND OR v_owner IS DISTINCT FROM v_user THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;

  IF p_tipo = 'servico' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.servicos s
      WHERE s.id = p_conteudo_id AND s.company_id = p_company_id
    ) THEN
      RAISE EXCEPTION 'REGISTO_NAO_ENCONTRADO' USING ERRCODE = 'P0002';
    END IF;

    ALTER TABLE public.pedidos_servico DISABLE TRIGGER pedidos_servico_validar_servico;
    UPDATE public.pedidos_servico
      SET servico_id = NULL
      WHERE servico_id = p_conteudo_id;
    ALTER TABLE public.pedidos_servico ENABLE TRIGGER pedidos_servico_validar_servico;

    UPDATE public.pedidos_servico_empresa
      SET servico_id = NULL
      WHERE servico_id = p_conteudo_id;
    UPDATE public.avaliacoes SET servico_id = NULL WHERE servico_id = p_conteudo_id;
    UPDATE public.denuncias SET servico_id = NULL WHERE servico_id = p_conteudo_id;
    DELETE FROM public.servicos WHERE id = p_conteudo_id AND company_id = p_company_id;

  ELSIF p_tipo = 'produto' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.produtos p
      WHERE p.id = p_conteudo_id AND p.company_id = p_company_id
    ) THEN
      RAISE EXCEPTION 'REGISTO_NAO_ENCONTRADO' USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(
      jsonb_agg(jsonb_build_object('bucket', 'produtos', 'path', pi.url)),
      '[]'::jsonb
    ) INTO v_objects
    FROM public.produto_imagens pi
    WHERE pi.produto_id = p_conteudo_id
      AND pi.url IS NOT NULL
      AND pi.url <> '';

    -- O pedido mantém os dados, quantidades e valores; apenas perde a ligação
    -- ao produto que deixou de existir.
    ALTER TABLE public.pedidos_produto DISABLE TRIGGER trg_proteger_pedido_produto;
    UPDATE public.pedidos_produto
      SET produto_id = NULL
      WHERE produto_id = p_conteudo_id;
    ALTER TABLE public.pedidos_produto ENABLE TRIGGER trg_proteger_pedido_produto;

    ALTER TABLE public.produto_imagens DISABLE TRIGGER trg_produto_imagens_validar_minimo;
    DELETE FROM public.produto_imagens WHERE produto_id = p_conteudo_id;
    ALTER TABLE public.produto_imagens ENABLE TRIGGER trg_produto_imagens_validar_minimo;
    DELETE FROM public.produtos WHERE id = p_conteudo_id AND company_id = p_company_id;

  ELSE
    RAISE EXCEPTION 'TIPO_INVALIDO' USING ERRCODE = '22023';
  END IF;

  RETURN jsonb_build_object('eliminado', true, 'objects', v_objects);
END;
$function$;

REVOKE ALL ON FUNCTION public.eliminar_conteudo_empresa(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_conteudo_empresa(text, uuid, uuid) TO authenticated;

-- A administração segue exactamente as mesmas regras de preservação.
CREATE OR REPLACE FUNCTION public.admin_eliminar_conteudo(
  p_entity_type text,
  p_entity_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v_label text;
  v_owner uuid;
  v_encontrado boolean := false;
BEGIN
  IF v_admin IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'ACESSO_NEGADO';
  END IF;

  IF p_entity_type = 'servico' THEN
    SELECT titulo INTO v_label FROM public.servicos WHERE id = p_entity_id;
    v_encontrado := FOUND;
    IF v_encontrado THEN
      ALTER TABLE public.pedidos_servico DISABLE TRIGGER pedidos_servico_validar_servico;
      UPDATE public.pedidos_servico SET servico_id = NULL WHERE servico_id = p_entity_id;
      ALTER TABLE public.pedidos_servico ENABLE TRIGGER pedidos_servico_validar_servico;
      UPDATE public.pedidos_servico_empresa SET servico_id = NULL WHERE servico_id = p_entity_id;
      UPDATE public.avaliacoes SET servico_id = NULL WHERE servico_id = p_entity_id;
      UPDATE public.denuncias SET servico_id = NULL WHERE servico_id = p_entity_id;
      DELETE FROM public.servicos WHERE id = p_entity_id;
    END IF;

  ELSIF p_entity_type = 'vaga' THEN
    RAISE EXCEPTION 'VAGA_HISTORICA_PRESERVADA: encerre a vaga; candidaturas e notificações não podem ser apagadas.';

  ELSIF p_entity_type = 'produto' THEN
    SELECT titulo INTO v_label FROM public.produtos WHERE id = p_entity_id;
    v_encontrado := FOUND;
    IF v_encontrado THEN
      ALTER TABLE public.pedidos_produto DISABLE TRIGGER trg_proteger_pedido_produto;
      UPDATE public.pedidos_produto SET produto_id = NULL WHERE produto_id = p_entity_id;
      ALTER TABLE public.pedidos_produto ENABLE TRIGGER trg_proteger_pedido_produto;

      ALTER TABLE public.produto_imagens DISABLE TRIGGER trg_produto_imagens_validar_minimo;
      DELETE FROM public.produto_imagens WHERE produto_id = p_entity_id;
      ALTER TABLE public.produto_imagens ENABLE TRIGGER trg_produto_imagens_validar_minimo;
      DELETE FROM public.produtos WHERE id = p_entity_id;
    END IF;

  ELSIF p_entity_type = 'empresa' THEN
    SELECT name, user_id INTO v_label, v_owner FROM public.companies WHERE id = p_entity_id;
    v_encontrado := FOUND;
    IF v_encontrado THEN
      PERFORM negomapa_private.remover_empresa_preservando_terceiros(p_entity_id);
      PERFORM negomapa_private.devolver_conta_a_cliente(v_owner);
    END IF;

  ELSE
    RAISE EXCEPTION 'TIPO_INVALIDO';
  END IF;

  IF NOT v_encontrado THEN
    RAISE EXCEPTION 'REGISTO_NAO_ENCONTRADO';
  END IF;

  INSERT INTO public.admin_content_deletion_audit
    (admin_id, entity_type, entity_id, entity_label)
  VALUES
    (v_admin, p_entity_type, p_entity_id, v_label);
END;
$function$;

COMMIT;

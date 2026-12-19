-- Mantém o tipo de conta sincronizado quando a administração aprova um perfil
-- profissional e avisa a empresa quando recebe um novo pedido de produto.

CREATE OR REPLACE FUNCTION public.admin_avaliar_profissional(
  p_id uuid,
  p_estado text,
  p_motivo text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_account_type text;
  v_account_status text;
  v_is_active boolean;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Apenas administradores podem avaliar profissionais'
      USING errcode = '42501';
  END IF;
  IF p_estado NOT IN ('pendente', 'aprovado', 'rejeitado', 'suspenso') THEN
    RAISE EXCEPTION 'Estado inválido' USING errcode = '22023';
  END IF;
  IF p_estado = 'rejeitado' AND (p_motivo IS NULL OR length(btrim(p_motivo)) < 10) THEN
    RAISE EXCEPTION 'O motivo da rejeição é obrigatório (mínimo 10 caracteres)';
  END IF;

  SELECT user_id INTO v_user_id
  FROM public.profissionais WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profissional não encontrado' USING errcode = 'P0002';
  END IF;

  IF p_estado = 'aprovado' THEN
    SELECT account_type, account_status, is_active
      INTO v_account_type, v_account_status, v_is_active
    FROM public.profiles WHERE id = v_user_id FOR UPDATE;

    IF NOT FOUND OR v_account_status IS DISTINCT FROM 'active' OR v_is_active IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'A conta do profissional tem de estar activa para aprovação' USING errcode = '22023';
    END IF;
    IF v_account_type NOT IN ('cliente', 'profissional') THEN
      RAISE EXCEPTION 'A conta não pode ser aprovada como profissional neste estado' USING errcode = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM public.companies WHERE user_id = v_user_id) THEN
      RAISE EXCEPTION 'A conta tem uma empresa associada e não pode ser aprovada como profissional' USING errcode = '22023';
    END IF;

    PERFORM set_config('negomapa.self_service_account', 'on', true);
    UPDATE public.profiles
       SET account_type = 'profissional', updated_at = now()
     WHERE id = v_user_id AND account_type IN ('cliente', 'profissional');

    UPDATE public.account_type_change_requests
       SET status = 'approved', reviewed_at = now(), reviewed_by = auth.uid(),
           review_reason = 'Aprovado na avaliação do perfil profissional.'
     WHERE user_id = v_user_id
       AND requested_account_type = 'profissional'
       AND status = 'pending';
  END IF;

  UPDATE public.profissionais
     SET estado = p_estado,
         motivo_rejeicao = CASE WHEN p_estado = 'rejeitado' THEN btrim(p_motivo) ELSE NULL END,
         avaliado_em = now(), avaliado_por = auth.uid()
   WHERE id = p_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.notificar_empresa_novo_pedido_produto()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT c.user_id INTO v_user_id
  FROM public.companies c WHERE c.id = NEW.empresa_id;

  IF v_user_id IS NOT NULL THEN
    INSERT INTO public.notificacoes (user_id, tipo, titulo, corpo, canal, referencia_id)
    VALUES (
      v_user_id, 'pedido_produto_novo', 'Novo pedido de produto',
      'A sua empresa recebeu um novo pedido. Consulte os detalhes na área de gestão de pedidos.',
      'plataforma', NEW.id
    );
  END IF;
  RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS trg_notificar_empresa_novo_pedido_produto ON public.pedidos_produto;
CREATE TRIGGER trg_notificar_empresa_novo_pedido_produto
AFTER INSERT ON public.pedidos_produto
FOR EACH ROW EXECUTE FUNCTION public.notificar_empresa_novo_pedido_produto();

REVOKE ALL ON FUNCTION public.notificar_empresa_novo_pedido_produto() FROM PUBLIC, anon, authenticated;

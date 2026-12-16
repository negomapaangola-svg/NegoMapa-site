DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid LANGUAGE sql STABLE
SET search_path = ''
AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT false $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  account_type text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.companies (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  is_approved boolean NOT NULL DEFAULT true,
  estado text NOT NULL DEFAULT 'aprovado',
  name text NOT NULL DEFAULT 'Loja Teste',
  rua text NOT NULL DEFAULT 'Rua da Loja',
  bairro text NOT NULL DEFAULT 'Maianga',
  referencia_localizacao text NOT NULL DEFAULT 'Próximo ao mercado',
  horario_atendimento text NOT NULL DEFAULT '08:00–17:00'
);
CREATE TABLE public.produtos (
  id uuid PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES public.companies(id),
  preco numeric NOT NULL,
  preco_promocional numeric,
  quantidade_stock integer,
  disponibilidade text NOT NULL DEFAULT 'disponivel_hoje',
  faz_entrega boolean NOT NULL DEFAULT false,
  custo_entrega numeric,
  bairros_entrega text[] DEFAULT '{}',
  municipio text DEFAULT 'Luanda',
  provincia text DEFAULT 'Luanda',
  permite_levantamento boolean NOT NULL DEFAULT true,
  estado_aprovacao text NOT NULL DEFAULT 'aprovado',
  criado_por uuid,
  motivo_rejeicao text,
  avaliado_em timestamptz,
  avaliado_por uuid
);
CREATE TABLE public.produto_imagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  produto_id uuid NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  url text NOT NULL,
  ordem integer NOT NULL DEFAULT 0
);

-- Trigger legado: anexar a primeira imagem aprovava automaticamente o produto.
-- A migração da PR deve removê-lo para que a publicação seja explícita e segura.
CREATE OR REPLACE FUNCTION public.aprovar_produto_apos_primeira_imagem()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $legacy$
BEGIN
  UPDATE public.produtos
     SET estado_aprovacao = 'aprovado'
   WHERE id = NEW.produto_id
     AND estado_aprovacao IS DISTINCT FROM 'aprovado'
     AND EXISTS (SELECT 1 FROM public.produto_imagens pi WHERE pi.produto_id = NEW.produto_id);
  RETURN NEW;
END;
$legacy$;
CREATE TRIGGER trg_produto_aprovar_apos_primeira_imagem
AFTER INSERT ON public.produto_imagens
FOR EACH ROW EXECUTE FUNCTION public.aprovar_produto_apos_primeira_imagem();

CREATE TABLE public.pedidos_produto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_pedido text NOT NULL UNIQUE DEFAULT 'NP-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 6)),
  produto_id uuid NOT NULL REFERENCES public.produtos(id),
  empresa_id uuid NOT NULL REFERENCES public.companies(id),
  cliente_id uuid REFERENCES public.profiles(id),
  nome_cliente text NOT NULL,
  telefone text NOT NULL,
  quantidade integer NOT NULL CHECK (quantidade > 0),
  modo_recebimento text NOT NULL CHECK (modo_recebimento IN ('levantamento','entrega')),
  endereco text,
  bairro text,
  ponto_referencia text,
  preferencia_pagamento text NOT NULL DEFAULT 'cash' CHECK (preferencia_pagamento IN ('multicaixa_express','tpa','cash','transferencia')),
  observacoes text,
  subtotal numeric NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  taxa_entrega numeric NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0),
  total numeric NOT NULL DEFAULT 0 CHECK (total >= 0),
  estado text NOT NULL DEFAULT 'enviado' CHECK (estado IN ('enviado','aceite','a_preparar','a_caminho','pronto','entregue','recusado','cancelado')),
  criado_em timestamptz NOT NULL DEFAULT now(),
  actualizado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pedidos_produto ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.profiles, public.companies, public.produtos, public.produto_imagens TO authenticated;
GRANT UPDATE ON public.produtos TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.pedidos_produto TO authenticated;
CREATE PUBLICATION supabase_realtime;

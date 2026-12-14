drop view if exists public.produtos_publicos;

create view public.produtos_publicos as
select
  p.id,
  p.slug,
  p.titulo,
  p.descricao,
  p.preco,
  p.preco_promocional,
  p.preco_tipo,
  p.estado_produto,
  p.entrega,
  p.provincia,
  p.municipio,
  p.categoria_id,
  p.quantidade_stock,
  p.disponibilidade,
  p.faz_entrega,
  p.custo_entrega,
  p.tempo_entrega,
  p.bairros_entrega,
  p.permite_levantamento,
  p.ponto_referencia,
  p.criado_em,
  c.id as company_id,
  c.name as empresa_nome,
  c.bairro as empresa_bairro,
  c.whatsapp as empresa_whatsapp,
  c.horario_atendimento,
  c.rua,
  c.referencia_localizacao
from public.produtos p
join public.companies c on c.id = p.company_id
where p.estado_aprovacao = 'aprovado'
  and c.estado = 'aprovado';

grant select on public.produtos_publicos to anon, authenticated;
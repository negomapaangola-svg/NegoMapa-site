begin;
select set_config('negomapa.devolucao_cliente','on',true);
update public.profiles p
   set account_type = null,
       nome = null,
       morada = null,
       telefone = null,
       whatsapp = null,
       avatar_url = null,
       localizacao_provincia = null,
       localizacao_municipio = null,
       localizacao_bairro = null,
       latitude_aproximada = null,
       longitude_aproximada = null,
       consentimento_localizacao = false,
       consentimento_actualizado_em = null,
       profile_completed_at = null,
       updated_at = now()
 where p.account_type = 'cliente'
   and exists (
     select 1 from public.account_type_change_requests r
     where r.user_id = p.id and r.status = 'pending'
   );
commit;
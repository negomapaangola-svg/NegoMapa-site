# Verificação em dois passos para administradores (T5)

A área `/admin` exige uma sessão com código TOTP (aplicação de autenticação). A verificação é feita em duas fases, para não bloquear a administração.

## Estado técnico

| Camada | Mecanismo | Fase |
| --- | --- | --- |
| Páginas `/admin/*` | `src/app/admin/layout.tsx`: exige papel de administrador e sessão `aal2`; senão redireciona para `/autenticacao-admin` | Fase 1 (app) |
| Página de verificação | `src/app/autenticacao-admin/`: inscrição do TOTP (QR + chave manual) ou introdução do código | Fase 1 (app) |
| Login | `loginAction` usa `is_admin_papel()`, para que o administrador seja encaminhado para `/admin` e depois para a verificação | Fase 1 (app) |
| Base de dados (`is_admin()`) | RLS de administração, RPCs e acções com serviço-role (que chamam `isAdmin()`) recusam sessões `aal1` | Fase 2 (migração `20261218100000_admin_exige_mfa.sql`, estado **pendente**) |

Migrações:
- `20261218090000_admin_papel_sem_mfa.sql`: função `is_admin_papel()`. Aplicada, sem efeito nas regras de acesso.
- `20261218100000_admin_exige_mfa.sql`: `is_admin()` passa a exigir `aal2`. **Não aplicar** antes da checklist abaixo.

## Ordem de activação

1. Confirmar no painel do Supabase, nas definições de autenticação (secção de MFA), que a verificação TOTP está activa para inscrição e verificação.
2. Ter pelo menos **dois** administradores activos, cada um com uma aplicação de autenticação instalada no telemóvel.
3. Fazer deploy da app (`main`). Ao entrar em `/admin`, cada administrador é encaminhado para `/autenticacao-admin` e configura o TOTP.
4. Cada administrador confirma que entra em `/admin` com o código.
5. Verificar que todos os administradores activos têm um fator TOTP verificado:

```sql
select a.user_id, count(f.id) filter (where f.factor_type = 'totp' and f.status = 'verified') as totp_verificados
from public.admin_users a
join public.profiles p on p.id = a.user_id and p.is_active
left join auth.mfa_factors f on f.user_id = a.user_id
group by a.user_id;
```

   Só avançar se **todas** as linhas tiverem `totp_verificados >= 1`.
6. Aplicar a migração `20261218100000_admin_exige_mfa.sql` (Fase 2) e registar o estado como `equivalente` em `supabase/baseline/applied-migrations.txt`.
7. Testar (ver `supabase/tests/20261218_admin_mfa_testes.sql`).

## Recuperação: administrador perdeu o telemóvel

Não há códigos de recuperação. A recuperação é feita pelo dono do projecto, por SQL com permissões de dono, **depois de confirmar a identidade do administrador por outro canal**:

```sql
-- Substituir <UUID_DO_ADMIN> pelo id do utilizador. Apaga apenas os fatores TOTP desse utilizador.
delete from auth.mfa_factors where user_id = '<UUID_DO_ADMIN>' and factor_type = 'totp';
```

Depois, o administrador volta a entrar, passa pela verificação e configura um novo TOTP. Se for o único administrador e Fase 2 já estiver aplicada, a recuperação é a mesma, mas o acesso a `/admin` fica bloqueado até ao novo registo.

Nunca desactivar a verificação para toda a conta como solução de recuperação.

## Reversão

- Fase 2: aplicar `supabase/rollback/20261218100000_admin_exige_mfa_reversao.sql`. Repõe `is_admin()` sem `aal2`.
- Fase 1: reverter o deploy no Vercel para o commit anterior. A função `is_admin_papel()` pode ficar; não tem efeito.
- Remover a função: `supabase/rollback/20261218090000_admin_papel_sem_mfa_reversao.sql`.

## Limitações conhecidas

- Não foi possível executar `npm run lint`, `tsc` nem `build` no ambiente de trabalho (o registo npm não está acessível). A verificação é o build do Vercel e os testes manuais.
- O TOTP protege contra a perda de palavra-passe, não contra um dispositivo já comprometido com sessão activa.
- Inactividade de sessão continua fora deste ponto (T6).

-- Saldo bloqueado por ADM (valor que o lojista não pode sacar).
-- O painel mostra só o número; sem texto de "ADM bloqueou".

CREATE TABLE IF NOT EXISTS public.organization_balance_blocks (
  organization_id UUID NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  environment public.environment_type NOT NULL,
  amount_cents BIGINT NOT NULL DEFAULT 0 CHECK (amount_cents >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL,
  PRIMARY KEY (organization_id, environment)
);

CREATE INDEX IF NOT EXISTS organization_balance_blocks_org_idx
  ON public.organization_balance_blocks (organization_id);

COMMENT ON TABLE public.organization_balance_blocks IS
  'Valor (centavos) bloqueado pelo ADM por conta/ambiente. Não entra no sacar.';

ALTER TABLE public.organization_balance_blocks ENABLE ROW LEVEL SECURITY;

-- Lojista (membro da conta) só lê o valor bloqueado.
DROP POLICY IF EXISTS organization_balance_blocks_select_member ON public.organization_balance_blocks;
CREATE POLICY organization_balance_blocks_select_member
  ON public.organization_balance_blocks
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.organization_members m
      WHERE m.organization_id = organization_balance_blocks.organization_id
        AND m.user_id = auth.uid()
    )
  );

-- Escrita só via service role (backend ADM).
REVOKE INSERT, UPDATE, DELETE ON public.organization_balance_blocks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.organization_balance_blocks TO authenticated;
GRANT ALL ON public.organization_balance_blocks TO service_role;

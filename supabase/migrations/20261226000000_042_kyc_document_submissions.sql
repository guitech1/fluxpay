-- ============================================================
-- 042 — KYC documental (frente, verso, selfie)
-- Arquivos no Storage bucket kyc-documents; banco so metadados.
-- Status org continua: none | pending | verified | rejected
-- ============================================================

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS kyc_bypass boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS kyc_bypass_reason text,
  ADD COLUMN IF NOT EXISTS kyc_reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS kyc_reviewed_at timestamptz;

COMMENT ON COLUMN organizations.kyc_bypass IS
  'true quando ADM liberou a conta sem exigir documentos.';

CREATE TABLE IF NOT EXISTS kyc_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
  front_path text,
  back_path text,
  selfie_path text,
  rejection_reason text,
  reviewed_at timestamptz,
  reviewed_by uuid,
  files_deleted_at timestamptz,
  submitted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kyc_submissions_org_created
  ON kyc_submissions (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_kyc_submissions_pending
  ON kyc_submissions (created_at DESC)
  WHERE status = 'pending';

ALTER TABLE kyc_submissions ENABLE ROW LEVEL SECURITY;

-- Apenas service role / backend (sem policies para authenticated)
DROP POLICY IF EXISTS kyc_submissions_no_direct ON kyc_submissions;
CREATE POLICY kyc_submissions_no_direct ON kyc_submissions
  FOR ALL TO authenticated
  USING (false)
  WITH CHECK (false);

-- Bucket privado (idempotente via SQL se storage disponivel)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kyc-documents',
  'kyc-documents',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880;

-- Contas criadas antes da data da migration sao grandfathered e nao reenviam KYC.
-- O corte evita dispensar por engano contas novas criadas depois da migration.
ALTER TABLE organizations
  ALTER COLUMN kyc_required SET DEFAULT true;

UPDATE organizations
SET kyc_required = false
WHERE created_at < TIMESTAMPTZ '2026-12-26 00:00:00+00';

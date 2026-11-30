-- Produção pode estar sem provider_response (migration 015 nunca aplicada / schema divergente).
-- Backend grava JSON do adquirente aqui; MED e comprovante leem quando existir.

alter table public.withdrawal_requests
  add column if not exists provider_response jsonb;

alter table public.withdrawal_requests
  add column if not exists metadata jsonb default '{}'::jsonb;

comment on column public.withdrawal_requests.provider_response is
  'Resposta bruta / metadados do adquirente no cashout (acquirer, attempts, raw).';

-- Contestação de Pix (MED) — solicitações da carteira digital
create table if not exists public.med_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  environment text not null default 'live',
  withdrawal_id uuid references public.withdrawal_requests(id) on delete set null,
  reason text not null check (reason in ('fraud', 'wrong_amount', 'no_agreement')),
  phone text not null,
  email text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'closed')),
  requested_by uuid,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists med_requests_org_created_idx
  on public.med_requests (organization_id, created_at desc);

create index if not exists med_requests_status_idx
  on public.med_requests (status, created_at desc);

alter table public.med_requests enable row level security;

-- Leitura/escrita só via service role (API backend); sem policy para anon/authenticated.

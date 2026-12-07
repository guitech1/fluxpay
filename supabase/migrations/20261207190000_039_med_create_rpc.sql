-- 039: RPC para criar MED sem depender do schema cache do PostgREST na tabela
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

grant all on table public.med_requests to postgres, service_role;

create or replace function public.fluxpay_create_med_request(
  p_organization_id uuid,
  p_environment text,
  p_withdrawal_id uuid,
  p_reason text,
  p_phone text,
  p_email text,
  p_requested_by uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  w public.withdrawal_requests%rowtype;
  r public.med_requests%rowtype;
begin
  if p_reason is null or p_reason not in ('fraud', 'wrong_amount', 'no_agreement') then
    raise exception 'motivo invalido' using errcode = '22023';
  end if;

  if p_phone is null or length(regexp_replace(p_phone, '\D', '', 'g')) < 10 then
    raise exception 'telefone invalido' using errcode = '22023';
  end if;

  if p_email is null or position('@' in p_email) = 0 then
    raise exception 'email invalido' using errcode = '22023';
  end if;

  select * into w
    from public.withdrawal_requests
   where id = p_withdrawal_id
     and organization_id = p_organization_id
     and environment::text = coalesce(p_environment, 'live');

  if not found then
    raise exception 'transacao nao encontrada' using errcode = 'P0002';
  end if;

  if w.status not in ('completed', 'processing', 'approved', 'pending') then
    raise exception 'status nao permite contestacao: %', w.status using errcode = '55000';
  end if;

  insert into public.med_requests (
    organization_id, environment, withdrawal_id, reason, phone, email, status, requested_by
  ) values (
    p_organization_id,
    coalesce(p_environment, 'live'),
    p_withdrawal_id,
    p_reason,
    regexp_replace(p_phone, '\D', '', 'g'),
    lower(trim(p_email)),
    'open',
    p_requested_by
  )
  returning * into r;

  return jsonb_build_object(
    'id', r.id,
    'organization_id', r.organization_id,
    'environment', r.environment,
    'withdrawal_id', r.withdrawal_id,
    'reason', r.reason,
    'phone', r.phone,
    'email', r.email,
    'status', r.status,
    'created_at', r.created_at
  );
end;
$$;

revoke all on function public.fluxpay_create_med_request(uuid, text, uuid, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.fluxpay_create_med_request(uuid, text, uuid, text, text, text, uuid)
  to service_role;

notify pgrst, 'reload schema';

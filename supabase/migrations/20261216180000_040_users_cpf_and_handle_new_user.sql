-- 040: CPF do usuário (obrigatório no cadastro da app) + trigger de bootstrap

alter table public.users
  add column if not exists cpf text;

comment on column public.users.cpf is
  'CPF do usuário (somente dígitos). Obrigatório no signup da plataforma.';

-- Índice único parcial: um CPF por conta quando preenchido
create unique index if not exists users_cpf_unique
  on public.users (cpf)
  where cpf is not null and length(cpf) >= 11;

-- Atualiza o bootstrap de auth → public.users (schema fluxpay desde migration 008)
create or replace function fluxpay.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.users (id, email, full_name, avatar_url, cpf)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name', ''
    )), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), ''),
    nullif(regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'cpf', ''),
      '\D', '', 'g'
    ), '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.users.full_name, excluded.full_name),
        avatar_url = coalesce(public.users.avatar_url, excluded.avatar_url),
        cpf = coalesce(public.users.cpf, excluded.cpf);
  return new;
end;
$$;

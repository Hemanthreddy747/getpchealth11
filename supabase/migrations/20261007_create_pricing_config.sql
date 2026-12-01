-- Admin-editable pricing configuration.
--
-- A single-row table that stores the live prices shown on the store front and
-- used when creating Razorpay payment links. Values are in paise; 100 paise = ₹1.
-- The server falls back to env/defaults if this row is missing, so deploys remain
-- safe before the migration is applied.

create table if not exists public.pricing_config (
  id integer primary key default 1 check (id = 1),
  individual_amount_paise integer not null check (individual_amount_paise > 0),
  individual_days integer not null check (individual_days > 0),
  credit_amount_paise integer not null check (credit_amount_paise > 0),
  credit_days integer not null check (credit_days > 0),
  credit_min integer not null default 1 check (credit_min > 0),
  credit_max integer not null default 500 check (credit_max >= credit_min),
  updated_at timestamptz not null default now(),
  updated_by text
);

comment on table public.pricing_config is
  'Singleton row holding live pricing. Edited by admins from the dashboard; read by the server when creating payment links.';

insert into public.pricing_config (
  id,
  individual_amount_paise,
  individual_days,
  credit_amount_paise,
  credit_days,
  credit_min,
  credit_max,
  updated_by
)
values (1, 100, 90, 100, 30, 1, 500, 'migration:default-1rs')
on conflict (id) do nothing;

alter table public.pricing_config enable row level security;

drop policy if exists "Admins can read pricing_config" on public.pricing_config;
create policy "Admins can read pricing_config"
  on public.pricing_config
  for select
  to authenticated
  using ((select public.is_admin()));

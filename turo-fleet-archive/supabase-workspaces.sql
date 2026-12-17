-- Раздельные аккаунты (рабочие пространства): «Общий» (main) и «Илья» (ilya).
-- Каждая строка данных принадлежит одному пространству. Сайт присылает текущее
-- в заголовке x-workspace (lib/supabase.ts); без заголовка — main (бот, агенты, cron).
-- Чужое пространство не видно и не пишется; всё, кроме main, — только admin.

create or replace function public.current_ws() returns text
language sql stable set search_path = public as $$
  select coalesce(nullif(current_setting('request.headers', true)::json ->> 'x-workspace', ''), 'main')
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'cars','car_blocks','expenses','claims','sticker_cars','sticker_changes',
    'revenue_accounts','revenue_cars','revenue_entries','revenue_month_expenses',
    'revenue_payments','salary_deductions','activity_log','maintenance']
  loop
    -- существующие строки → main
    execute format('alter table public.%I add column if not exists workspace text not null default %L', t, 'main');
    execute format('alter table public.%I alter column workspace set default public.current_ws()', t);
    execute format('alter table public.%I add constraint %I check (workspace in (%L, %L))', t, t || '_workspace_check', 'main', 'ilya');
    execute format('create index if not exists %I on public.%I (workspace)', t || '_workspace_idx', t);
    -- ограничивающая политика: действует вместе с правилами по разделам
    execute format('create policy "workspace" on public.%I as restrictive for all to authenticated
      using (workspace = public.current_ws() and (workspace = %L or public.is_admin()))
      with check (workspace = public.current_ws() and (workspace = %L or public.is_admin()))', t, 'main', 'main');
  end loop;
end $$;

-- Расходы месяца: один на месяц в каждом пространстве
alter table public.revenue_month_expenses drop constraint revenue_month_expenses_pkey;
alter table public.revenue_month_expenses add primary key (workspace, period);
-- (на время выкладки кода был ещё unique (period); снят миграцией workspaces_finish)

-- Аккаунты «Доходов»: ключ уникален внутри пространства
alter table public.revenue_cars drop constraint revenue_cars_account_fkey;
alter table public.revenue_accounts drop constraint revenue_accounts_pkey;
alter table public.revenue_accounts add primary key (workspace, key);
alter table public.revenue_cars add constraint revenue_cars_account_fkey
  foreign key (workspace, account) references public.revenue_accounts (workspace, key)
  on update cascade on delete cascade;

-- 16.12.2026, миграция workspace_access_by_permission: доступ к аккаунту не только админу,
-- но и по галочке в «Команде» (permissions содержит 'ws:<ключ>')
create or replace function public.can_ws(ws text) returns boolean
language sql stable security definer set search_path = public as $$
  select ws = 'main' or exists (
    select 1 from profiles p where p.id = auth.uid() and (p.role = 'admin' or ('ws:' || ws) = any(p.permissions))
  )
$$;
revoke all on function public.can_ws(text) from public, anon;
grant execute on function public.can_ws(text) to authenticated, service_role;
do $$
declare t text;
begin
  for t in select c.relname from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
           where p.polname = 'workspace' and n.nspname = 'public' loop
    execute format('alter policy "workspace" on public.%I using (workspace = current_ws() and can_ws(workspace)) with check (workspace = current_ws() and can_ws(workspace))', t);
  end loop;
end $$;

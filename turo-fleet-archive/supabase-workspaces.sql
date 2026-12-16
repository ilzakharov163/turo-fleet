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
-- временно, пока на сайте старый код с onConflict 'period'; снимается миграцией workspaces_finish
alter table public.revenue_month_expenses add constraint revenue_month_expenses_period_key unique (period);

-- Аккаунты «Доходов»: ключ уникален внутри пространства
alter table public.revenue_cars drop constraint revenue_cars_account_fkey;
alter table public.revenue_accounts drop constraint revenue_accounts_pkey;
alter table public.revenue_accounts add primary key (workspace, key);
alter table public.revenue_cars add constraint revenue_cars_account_fkey
  foreign key (workspace, account) references public.revenue_accounts (workspace, key)
  on update cascade on delete cascade;

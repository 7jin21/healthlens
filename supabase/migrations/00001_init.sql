-- HealthLens 初期スキーマ
-- すべてのテーブルでRLSを有効化し、本人のみアクセス可能にする。

-- =========================================================
-- 共通: updated_at 自動更新トリガー
-- =========================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =========================================================
-- profiles: ユーザープロフィール（分析コンテキスト用）
-- =========================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  birth_year int check (birth_year between 1900 and 2100),
  sex text check (sex in ('male', 'female', 'other')),
  height_cm numeric(5, 1) check (height_cm between 50 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- サインアップ時にプロフィール行を自動作成
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- metric_daily: Apple Health 由来の日次メトリクス時系列
-- date は記録時のデバイスローカル日付（UTC変換しない）
-- =========================================================
create table public.metric_daily (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  metric text not null,
  date date not null,
  value numeric not null,
  unit text not null,
  source text not null default 'apple_health',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, metric, date)
);

create index metric_daily_user_metric_date_idx
  on public.metric_daily (user_id, metric, date desc);

alter table public.metric_daily enable row level security;

create policy "metric_daily_select_own" on public.metric_daily
  for select using (auth.uid() = user_id);
create policy "metric_daily_insert_own" on public.metric_daily
  for insert with check (auth.uid() = user_id);
create policy "metric_daily_update_own" on public.metric_daily
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "metric_daily_delete_own" on public.metric_daily
  for delete using (auth.uid() = user_id);

create trigger metric_daily_set_updated_at
  before update on public.metric_daily
  for each row execute function public.set_updated_at();

-- =========================================================
-- inbody_records: InBody 測定記録（1日1件、再測定は上書き）
-- =========================================================
create table public.inbody_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_kg numeric check (weight_kg between 10 and 400),
  skeletal_muscle_kg numeric check (skeletal_muscle_kg between 5 and 100),
  body_fat_kg numeric check (body_fat_kg between 0 and 200),
  body_fat_pct numeric check (body_fat_pct between 1 and 70),
  bmi numeric check (bmi between 8 and 80),
  visceral_fat_level numeric check (visceral_fat_level between 1 and 30),
  bmr_kcal numeric check (bmr_kcal between 500 and 4000),
  inbody_score int check (inbody_score between 0 and 120),
  extra jsonb,
  source text not null default 'manual' check (source in ('manual', 'ai_extract')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, measured_on)
);

create index inbody_records_user_date_idx
  on public.inbody_records (user_id, measured_on desc);

alter table public.inbody_records enable row level security;

create policy "inbody_select_own" on public.inbody_records
  for select using (auth.uid() = user_id);
create policy "inbody_insert_own" on public.inbody_records
  for insert with check (auth.uid() = user_id);
create policy "inbody_update_own" on public.inbody_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "inbody_delete_own" on public.inbody_records
  for delete using (auth.uid() = user_id);

create trigger inbody_records_set_updated_at
  before update on public.inbody_records
  for each row execute function public.set_updated_at();

-- =========================================================
-- checkup_reports / checkup_results: 健康診断（受診回 + 検査項目）
-- =========================================================
create table public.checkup_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  checkup_date date not null,
  facility text,
  notes text,
  source text not null default 'manual' check (source in ('manual', 'ai_extract')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, checkup_date)
);

create index checkup_reports_user_date_idx
  on public.checkup_reports (user_id, checkup_date desc);

alter table public.checkup_reports enable row level security;

create policy "checkup_reports_select_own" on public.checkup_reports
  for select using (auth.uid() = user_id);
create policy "checkup_reports_insert_own" on public.checkup_reports
  for insert with check (auth.uid() = user_id);
create policy "checkup_reports_update_own" on public.checkup_reports
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "checkup_reports_delete_own" on public.checkup_reports
  for delete using (auth.uid() = user_id);

create trigger checkup_reports_set_updated_at
  before update on public.checkup_reports
  for each row execute function public.set_updated_at();

create table public.checkup_results (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.checkup_reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  item_code text not null,
  item_name text not null,
  value_num numeric,
  value_text text,
  unit text,
  ref_low numeric,
  ref_high numeric,
  judgment text,
  created_at timestamptz not null default now(),
  unique (report_id, item_code)
);

create index checkup_results_report_idx on public.checkup_results (report_id);
create index checkup_results_user_item_idx on public.checkup_results (user_id, item_code);

alter table public.checkup_results enable row level security;

create policy "checkup_results_select_own" on public.checkup_results
  for select using (auth.uid() = user_id);
create policy "checkup_results_insert_own" on public.checkup_results
  for insert with check (auth.uid() = user_id);
create policy "checkup_results_update_own" on public.checkup_results
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "checkup_results_delete_own" on public.checkup_results
  for delete using (auth.uid() = user_id);

-- 健診の保存（レポート + 項目一括）をアトミックに行う関数。
-- security invoker のため RLS がそのまま適用される。
create or replace function public.save_checkup_report(
  p_checkup_date date,
  p_facility text,
  p_source text,
  p_items jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_report_id uuid;
  v_item jsonb;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into public.checkup_reports (user_id, checkup_date, facility, source)
  values (auth.uid(), p_checkup_date, nullif(trim(p_facility), ''), p_source)
  on conflict (user_id, checkup_date)
  do update set facility = excluded.facility, source = excluded.source
  returning id into v_report_id;

  delete from public.checkup_results where report_id = v_report_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    insert into public.checkup_results
      (report_id, user_id, item_code, item_name, value_num, value_text, unit, ref_low, ref_high, judgment)
    values (
      v_report_id,
      auth.uid(),
      v_item ->> 'item_code',
      v_item ->> 'item_name',
      (v_item ->> 'value_num')::numeric,
      v_item ->> 'value_text',
      v_item ->> 'unit',
      (v_item ->> 'ref_low')::numeric,
      (v_item ->> 'ref_high')::numeric,
      v_item ->> 'judgment'
    );
  end loop;

  return v_report_id;
end;
$$;

revoke execute on function public.save_checkup_report from public, anon;
grant execute on function public.save_checkup_report to authenticated;

-- =========================================================
-- ai_reports: AI生成レポート
-- =========================================================
create table public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'comprehensive',
  title text not null,
  content_md text not null,
  input_summary jsonb,
  model text,
  created_at timestamptz not null default now()
);

create index ai_reports_user_created_idx
  on public.ai_reports (user_id, created_at desc);

alter table public.ai_reports enable row level security;

create policy "ai_reports_select_own" on public.ai_reports
  for select using (auth.uid() = user_id);
create policy "ai_reports_insert_own" on public.ai_reports
  for insert with check (auth.uid() = user_id);
create policy "ai_reports_delete_own" on public.ai_reports
  for delete using (auth.uid() = user_id);

-- =========================================================
-- ai_usage_log: AI呼び出しのレート制限用ログ
-- =========================================================
create table public.ai_usage_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('report', 'extract')),
  created_at timestamptz not null default now()
);

create index ai_usage_log_user_created_idx
  on public.ai_usage_log (user_id, created_at desc);

alter table public.ai_usage_log enable row level security;

create policy "ai_usage_select_own" on public.ai_usage_log
  for select using (auth.uid() = user_id);
create policy "ai_usage_insert_own" on public.ai_usage_log
  for insert with check (auth.uid() = user_id);

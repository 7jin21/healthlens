-- 健康判定の状態モデル
-- checkup_results に「判定結果」と「判定根拠」を保存する列を追加する。
-- ・判定はアプリが保存時に計算して確定する（lib/checkup/items.ts の evaluateCheckupItem）
-- ・既存行は null のまま。アプリ側は null なら従来通り読み取り時に計算するフォールバックを持つ
-- ・プロフィールの性別変更時は /api/profile が全行を再計算して更新する

alter table public.checkup_results
  add column status text
    check (status in ('normal', 'high', 'low', 'attention', 'not_evaluable', 'not_applicable', 'unreadable')),
  add column status_basis text
    check (status_basis in ('reported_range', 'catalog_range', 'qualitative', 'none')),
  add column ref_source text
    check (ref_source in ('reported', 'catalog')),
  add column applied_ref_low numeric,
  add column applied_ref_high numeric,
  add column applied_sex text
    check (applied_sex in ('male', 'female', 'other')),
  add column catalog_version text;

comment on column public.checkup_results.status is
  '保存時に確定した判定。normal/high/low=基準範囲判定, attention=定性陽性等, not_evaluable=値はあるが基準なし, not_applicable=対象外(将来用・現状は未使用), unreadable=値を読み取れず';
comment on column public.checkup_results.status_basis is
  '判定の根拠。reported_range=帳票記載の基準値 / catalog_range=アプリのカタログ基準値 / qualitative=定性記号 / none=判定せず';
comment on column public.checkup_results.ref_source is
  '適用した基準範囲の出典。reported=帳票記載 / catalog=アプリカタログ。基準なしは null';
comment on column public.checkup_results.applied_sex is
  'カタログ基準値の選択に適用した性別（ref_source=catalog のときのみ設定）';
comment on column public.checkup_results.catalog_version is
  '保存時のカタログ版数（lib/checkup/items.ts の CHECKUP_CATALOG_VERSION）';

-- 保存関数を新列対応に更新。
-- シグネチャは不変（p_items の各要素に判定フィールドが増えるのみ）。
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
      (report_id, user_id, item_code, item_name, value_num, value_text, unit,
       ref_low, ref_high, judgment,
       status, status_basis, ref_source, applied_ref_low, applied_ref_high,
       applied_sex, catalog_version)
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
      v_item ->> 'judgment',
      v_item ->> 'status',
      v_item ->> 'status_basis',
      v_item ->> 'ref_source',
      (v_item ->> 'applied_ref_low')::numeric,
      (v_item ->> 'applied_ref_high')::numeric,
      v_item ->> 'applied_sex',
      v_item ->> 'catalog_version'
    );
  end loop;

  return v_report_id;
end;
$$;

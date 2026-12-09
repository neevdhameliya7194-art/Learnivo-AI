-- 1. XP is checked by the server when it syncs.
--    Until now the device decided how much XP an event was worth and how many could be earned a
--    day; the server only refused the same event twice. Now the server:
--      * accepts only known kinds of XP event, with a sane event key and day,
--      * writes the amount itself from the table below (the device's number is ignored),
--      * enforces the daily cap per kind across all of a student's devices,
--      * never lets a stored XP event be edited afterwards.
--    The table mirrors XP_RULES in packages/shared/src/xp.ts; a unit test compares the two.
--    What the server still cannot know is whether the activity really happened (quizzes are
--    scored on the device so they work offline). See ADR-134.
-- 2. Moderators can list frozen groups and unfreeze them without needing an open report.
-- Additive only: existing XP rows are not changed.

create or replace function public.xp_rule(p_kind text, out amount int, out daily_cap int)
language sql immutable set search_path = '' as $$
  select r.amount, r.daily_cap from (values
    ('session', 10, 6),
    ('review_set', 15, 8),
    ('quiz', 25, 8),
    ('quiz_bonus', 20, 8),
    ('daily_mission', 50, 1),
    ('coding_challenge', 30, 5),
    ('mock_exam', 100, 2),
    ('mastery_milestone', 75, 5),
    ('weekly_goal', 150, 1)
  ) as r(kind, amount, daily_cap) where r.kind = p_kind;
$$;
revoke all on function public.xp_rule(text) from public, anon, authenticated;

create or replace function public.sync_records_xp_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rule record;
  k text := new.payload ->> 'kind';
  d text := new.payload ->> 'day';
  key text := new.payload ->> 'eventKey';
begin
  if tg_op = 'UPDATE' then
    -- An XP event is a fact: once stored it cannot be rewritten. Only the deleted flag may change
    -- (deleting your data), and a deleted event still counts towards that day's cap.
    new.payload := old.payload;
    return new;
  end if;

  -- A retried upload of a row that is already stored, or an event another device already earned:
  -- let the normal conflict handling deal with it (no-op, or the unique eventKey index).
  if exists (select 1 from public.sync_records s where s.user_id = new.user_id and s.collection = 'xp' and (s.id = new.id or s.payload ->> 'eventKey' = key)) then
    return new;
  end if;

  select * into rule from public.xp_rule(k);
  if rule.amount is null then raise exception 'xp_bad_kind'; end if;
  if key is null or char_length(key) < 1 or char_length(key) > 160 then raise exception 'xp_bad_event'; end if;
  if d is null or d !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'xp_bad_day'; end if;
  begin
    -- Work done offline may sync weeks later; a day in the future (beyond time zones) is refused.
    if d::date > (now() at time zone 'utc')::date + 1 or d::date < (now() at time zone 'utc')::date - 60 then
      raise exception 'xp_bad_day';
    end if;
  exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'xp_bad_day';
  end;
  if (select count(*) from public.sync_records s
      where s.user_id = new.user_id and s.collection = 'xp' and s.payload ->> 'kind' = k and s.payload ->> 'day' = d) >= rule.daily_cap then
    raise exception 'xp_daily_cap';
  end if;
  new.payload := jsonb_set(new.payload, '{amount}', to_jsonb(rule.amount));
  return new;
end;
$$;
revoke all on function public.sync_records_xp_guard() from public, anon, authenticated;

drop trigger if exists sync_records_xp_guard on public.sync_records;
create trigger sync_records_xp_guard before insert or update on public.sync_records
  for each row when (new.collection = 'xp') execute function public.sync_records_xp_guard();

create index if not exists sync_records_xp_kind_day on public.sync_records (user_id, (payload ->> 'kind'), (payload ->> 'day')) where collection = 'xp';

-- The student's XP as the server counts it (deleted events excluded).
create or replace function public.my_xp() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', coalesce(sum((payload ->> 'amount')::int), 0),
    'events', count(*)
  ) from public.sync_records where user_id = auth.uid() and collection = 'xp' and not deleted;
$$;
revoke all on function public.my_xp() from public, anon;
grant execute on function public.my_xp() to authenticated;

-- ---------- Frozen groups for moderators ----------

create or replace function public.admin_frozen_groups() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'group_id', g.id, 'name', g.name, 'reason', g.suspended_reason, 'frozen_at', g.suspended_at,
      'members', (select count(*) from public.group_members m where m.group_id = g.id)
    ) order by g.suspended_at desc)
    from public.study_groups g where g.suspended_at is not null
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_frozen_groups() from public, anon;
grant execute on function public.admin_frozen_groups() to authenticated;

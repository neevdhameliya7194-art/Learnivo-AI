-- The API server records how each AI request ended, so the team can see the share of requests
-- that got an answer (the product spec §10 target: 98%). ai_request_logs has existed since the first
-- migration but nothing wrote to it. A row holds no question, answer or user: only the route,
-- provider, model, outcome, time taken and token counts. Rows older than 90 days are removed.
-- Additive only.

alter table public.ai_request_logs drop constraint if exists ai_request_logs_status_check;
alter table public.ai_request_logs add constraint ai_request_logs_status_check
  check (status in ('ok', 'busy', 'invalid', 'failed', 'interrupted', 'stopped')) not valid;
create index if not exists ai_request_logs_at on public.ai_request_logs (at);
create index if not exists ai_request_logs_request on public.ai_request_logs (request_id);

-- Called only by the API server with the secret key. A retried request keeps its latest outcome.
create or replace function public.log_ai_request(
  p_request_id text, p_route text, p_provider text, p_model text, p_status text,
  p_latency_ms integer, p_input_tokens integer default null, p_output_tokens integer default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('ok', 'busy', 'invalid', 'failed', 'interrupted', 'stopped') then raise exception 'bad_status'; end if;
  if p_request_id is null or char_length(p_request_id) not between 8 and 64 then raise exception 'bad_request_id'; end if;
  delete from public.ai_request_logs where request_id = p_request_id and route = left(p_route, 60);
  insert into public.ai_request_logs (request_id, route, provider, model, status, latency_ms, input_tokens, output_tokens)
  values (p_request_id, left(p_route, 60), left(p_provider, 40), left(p_model, 120), p_status,
          greatest(0, least(coalesce(p_latency_ms, 0), 600000)),
          case when p_input_tokens between 0 and 10000000 then p_input_tokens end,
          case when p_output_tokens between 0 and 10000000 then p_output_tokens end);
  -- Keep about 90 days: an occasional sweep is enough at this size.
  if random() < 0.02 then
    delete from public.ai_request_logs where at < now() - interval '90 days';
  end if;
end;
$$;
revoke all on function public.log_ai_request(text, text, text, text, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.log_ai_request(text, text, text, text, text, integer, integer, integer) to service_role;

-- admin_metrics() (20261209130000) plus the AI outcome counts for the last 30 days. These are
-- service figures, not about any student, so they are shown even when few students share usage.
create or replace function public.admin_metrics() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  measured int;
  result jsonb;
begin
  perform public.require_platform_admin();
  select count(distinct user_id) into measured from public.usage_days;
  result := jsonb_build_object(
    'minimum', 5,
    'measured_students', measured,
    'accounts', (select count(*) from auth.users),
    'feedback_open', (select count(*) from public.feedback_reports where status = 'open' and kind <> 'rating'),
    'ratings', (select count(*) from (select distinct on (user_id) rating from public.feedback_reports where kind = 'rating' order by user_id, created_at desc) r),
    'rating_average', (select round(avg(rating)::numeric, 2) from (select distinct on (user_id) rating from public.feedback_reports where kind = 'rating' order by user_id, created_at desc) r),
    'ai', (
      select jsonb_build_object(
        'days', 30,
        'requests', count(*) filter (where status <> 'stopped'),
        'ok', count(*) filter (where status = 'ok'),
        'busy', count(*) filter (where status = 'busy'),
        'invalid', count(*) filter (where status = 'invalid'),
        'failed', count(*) filter (where status = 'failed'),
        'interrupted', count(*) filter (where status = 'interrupted'),
        'stopped', count(*) filter (where status = 'stopped'),
        'median_ms', round((percentile_cont(0.5) within group (order by latency_ms) filter (where status = 'ok'))::numeric)
      )
      from public.ai_request_logs where at > now() - interval '30 days'
    )
  );
  if measured < 5 then return result || jsonb_build_object('too_few', true); end if;
  return result || (
    with firsts as (select user_id, min(day) as d0 from public.usage_days group by user_id),
    kept as (
      select n,
        count(*) filter (where f.d0 + n < current_date) as eligible,
        count(*) filter (where f.d0 + n < current_date and exists (select 1 from public.usage_days u where u.user_id = f.user_id and u.day = f.d0 + n)) as came_back,
        count(*) filter (where f.d0 + n < current_date and exists (select 1 from public.usage_days u where u.user_id = f.user_id and u.day >= f.d0 + n)) as came_back_later
      from firsts f cross join (values (1), (7), (30)) as d(n) group by n
    )
    select jsonb_build_object(
      'too_few', false,
      'active_today', (select count(distinct user_id) from public.usage_days where day = current_date),
      'active_7_days', (select count(distinct user_id) from public.usage_days where day > current_date - 7),
      'active_30_days', (select count(distinct user_id) from public.usage_days where day > current_date - 30),
      'first_day_students', (select count(*) from firsts where d0 < current_date),
      'first_day_activity', (select count(*) from firsts f where f.d0 < current_date and exists (select 1 from public.usage_days u where u.user_id = f.user_id and u.day = f.d0 and u.activities > 0)),
      'retention', (select jsonb_object_agg('d' || n, jsonb_build_object('eligible', eligible, 'came_back', came_back, 'came_back_later', came_back_later)) from kept),
      'error_days', (select count(*) from public.usage_days where day > current_date - 30 and errors > 0),
      'student_days', (select count(*) from public.usage_days where day > current_date - 30),
      'last_14_days', (
        select coalesce(jsonb_agg(jsonb_build_object('day', g.day, 'students', coalesce(s.students, 0), 'activities', coalesce(s.activities, 0), 'minutes', coalesce(s.minutes, 0)) order by g.day), '[]'::jsonb)
        from (select generate_series(current_date - 13, current_date, interval '1 day')::date as day) g
        left join (select day, count(*) as students, sum(activities) as activities, sum(minutes) as minutes from public.usage_days where day > current_date - 14 group by day) s on s.day = g.day
      )
    )
  );
end;
$$;
revoke all on function public.admin_metrics() from public, anon;
grant execute on function public.admin_metrics() to authenticated;

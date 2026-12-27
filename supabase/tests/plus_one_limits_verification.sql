-- Manual verification for 0016_plus_one_limits.sql.
--
-- Run by hand after applying migrations (Supabase SQL editor or psql). Everything
-- is ROLLED BACK. Expected output: a NOTICE line and no ERROR.
begin;

do $$
declare
  v_limits jsonb;
begin
  if not exists (select 1 from public.weddings) then
    insert into public.weddings default values;
  end if;

  update public.weddings set plus_one_limits = '{"colleagues": 2}';
  select plus_one_limits into v_limits from public.get_wedding_config();
  assert v_limits = '{"colleagues": 2}', 'the RSVP form can read the limits';

  begin
    update public.weddings set plus_one_limits = '[]';
    raise exception 'a non-object must be refused';
  exception when check_violation then null;
  end;

  assert has_function_privilege('anon', 'public.get_wedding_config()', 'execute'), 'still public';
  raise notice 'plus one limits: ok';
end $$;

rollback;

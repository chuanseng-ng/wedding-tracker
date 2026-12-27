-- ─────────────────────────────────────────────────────────────────────────────
-- 0016_plus_one_limits.sql
--
-- How many additional guests each relationship group may add on the RSVP form,
-- set in Wedding Setup, e.g. {"family": 6, "colleagues": 0}. A group that isn't
-- listed uses the app's default (src/lib/plusOnes.js), so nothing changes until
-- the couple saves a limit. The couple writes it under the existing
-- weddings_write policy.
--
-- Idempotent. get_wedding_config is reproduced from 0011 because Postgres cannot
-- patch a body; only plus_one_limits is new.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.weddings
  add column if not exists plus_one_limits jsonb not null default '{}'::jsonb
    check (jsonb_typeof(plus_one_limits) = 'object');

drop function if exists public.get_wedding_config();

create or replace function public.get_wedding_config()
returns table (
  id                      uuid,
  bride_name              text,
  groom_name              text,
  wedding_date            date,
  venue_name              text,
  venue_address           text,
  ceremony_time           text,
  dinner_time             text,
  tea_ceremony_time       text,
  slug                    text,
  love_story              text,
  dress_code              text,
  hero_image_url          text,
  hero_focal_point        text,
  fun_qa                  jsonb,
  rsvp_deadline           date,
  is_published            boolean,
  meal_options            text,
  getting_there           text,
  theme                   text,
  enable_fun_rsvp_options boolean,
  smoking_notice          text,
  parking_notice          text,
  content_translations    jsonb,
  theme_tokens            jsonb,
  section_photos          jsonb,
  enable_smart_rsvp       boolean,
  primary_meal_event_id   uuid,
  runsheet                jsonb,
  is_runsheet_published   boolean,
  extra_notice            text,
  enable_open_rsvp        boolean,
  enable_photowall        boolean,
  name_order              text,
  plus_one_limits         jsonb,
  lock_rsvp_after_deadline boolean,
  wedding_timezone        text,
  rsvp_locked             boolean
)
language sql
security definer
set search_path = public
as $$
  select
    id,
    bride_name,
    groom_name,
    wedding_date,
    venue_name,
    venue_address,
    to_char(ceremony_time,     'HH24:MI'),
    to_char(dinner_time,       'HH24:MI'),
    to_char(tea_ceremony_time, 'HH24:MI'),
    coalesce(slug, ''),
    coalesce(love_story, ''),
    coalesce(dress_code, ''),
    coalesce(hero_image_url, ''),
    coalesce(hero_focal_point, 'center'),
    coalesce(fun_qa, '[]'::jsonb),
    rsvp_deadline,
    coalesce(is_published, false),
    coalesce(meal_options, ''),
    coalesce(getting_there, ''),
    coalesce(theme, 'minimal'),
    coalesce(enable_fun_rsvp_options, false),
    coalesce(smoking_notice, ''),
    coalesce(parking_notice, ''),
    coalesce(content_translations, '{}'::jsonb),
    coalesce(theme_tokens, '{}'::jsonb),
    coalesce(section_photos, '{}'::jsonb),
    coalesce(enable_smart_rsvp, false),
    primary_meal_event_id,
    -- Draft runsheets are couple-internal coordination data: anon callers get
    -- an empty list until the couple flips the publish toggle. auth.role() is
    -- 'authenticated' for any signed-in account (couple or helper) and
    -- 'anon' / null for the public key alone.
    case
      when coalesce(is_runsheet_published, false)
        or coalesce(auth.role(), '') = 'authenticated'
      then coalesce(runsheet, '[]'::jsonb)
      else '[]'::jsonb
    end,
    coalesce(is_runsheet_published, false),
    coalesce(extra_notice, ''),
    coalesce(enable_open_rsvp, false),
    coalesce(enable_photowall, false),
    coalesce(name_order, 'bride_first'),
    plus_one_limits,
    coalesce(lock_rsvp_after_deadline, false),
    coalesce(nullif(trim(wedding_timezone), ''), 'Asia/Singapore'),
    public.is_rsvp_locked()
  from public.weddings
  limit 1;
$$;

-- Stays anon-callable: the PUBLIC RSVP form (RsvpPage.jsx) reads it to render the
-- couple's names/venue/theme and the enable_* flags. It is a read of non-secret
-- display config only (no guest data, and the rsvp/photowall pins are
-- deliberately NOT selected — they are read back only through the couple-only
-- get_open_rsvp_admin_config / get_photowall_admin_config RPCs), so anon read
-- is intentional, not a leak. rsvp_locked/wedding_timezone are display config too.
grant execute on function public.get_wedding_config() to anon, authenticated;

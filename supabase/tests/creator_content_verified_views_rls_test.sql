begin;

select plan(14);

select ok(
  (select c.relrowsecurity
   from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'creator_content_views'),
  'creator_content_views has RLS enabled'
);

select ok(
  has_table_privilege('authenticated', 'public.creator_content_views', 'SELECT'),
  'authenticated users can read only rows allowed by the existing read policy'
);

select ok(
  not has_table_privilege('authenticated', 'public.creator_content_views', 'INSERT'),
  'authenticated users cannot insert view rows directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.creator_content_views', 'UPDATE'),
  'authenticated users cannot rewrite view rows'
);

select ok(
  not has_table_privilege('authenticated', 'public.creator_content_views', 'DELETE'),
  'authenticated users cannot delete view rows directly'
);

select ok(
  not has_table_privilege('anon', 'public.creator_content_views', 'INSERT'),
  'anonymous requests cannot insert view rows'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.start_creator_content_view_session(uuid)',
    'EXECUTE'
  ),
  'authenticated users can start a playback session'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.start_creator_content_view_session(uuid)',
    'EXECUTE'
  ),
  'anonymous requests cannot start playback sessions'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.heartbeat_creator_content_view_session(uuid,numeric)',
    'EXECUTE'
  ),
  'authenticated users can send playback heartbeats'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.heartbeat_creator_content_view_session(uuid,numeric)',
    'EXECUTE'
  ),
  'anonymous requests cannot send playback heartbeats'
);

select ok(
  not has_table_privilege(
    'authenticated',
    'private.creator_content_view_sessions',
    'SELECT'
  ),
  'authenticated users cannot read private playback sessions'
);

select ok(
  not has_table_privilege(
    'authenticated',
    'private.creator_content_view_sessions',
    'INSERT'
  ),
  'authenticated users cannot create private playback sessions directly'
);

select ok(
  exists (
    select 1
    from pg_catalog.pg_indexes
    where schemaname = 'public'
      and tablename = 'creator_content_views'
      and indexname = 'creator_content_views_content_viewer_day_uidx'
  ),
  'a unique index limits an account to one content view per local day'
);

select ok(
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'creator_content_views'
      and column_name = 'view_day'
      and is_nullable = 'NO'
  ),
  'each counted view has a required local calendar day'
);

select * from finish();

rollback;

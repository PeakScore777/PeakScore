-- Discord-like poll ballot/results flow.
-- The public Realtime row carries only aggregate counts; individual vote rows remain private.
alter table public.community_message_polls
  add column if not exists total_voters integer not null default 0
    check (total_voters >= 0);

update public.community_message_polls as poll
set total_voters = (
  select count(distinct vote.user_id)::integer
  from public.community_message_poll_votes as vote
  where vote.poll_id = poll.id
)
where poll.total_voters = 0;

create or replace function public.create_community_message_poll(
  p_channel_id uuid,
  p_question text,
  p_options jsonb,
  p_duration_hours integer default 24,
  p_allow_multiple boolean default false
)
returns table(message_id uuid, poll_id uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_message_id uuid;
  v_poll_id uuid;
  v_options jsonb;
begin
  if v_actor is null or not private.is_current_user_community_founder() then
    raise exception 'Only the Founder can create community polls' using errcode = '42501';
  end if;

  if p_channel_id is null
     or char_length(btrim(coalesce(p_question, ''))) < 3
     or char_length(p_question) > 300 then
    raise exception 'Poll question must contain between 3 and 300 characters' using errcode = '22023';
  end if;

  if p_duration_hours is null or p_duration_hours not in (1, 4, 8, 24, 72, 168, 336) then
    raise exception 'Invalid poll duration' using errcode = '22023';
  end if;

  if p_options is null
     or jsonb_typeof(p_options) <> 'array' then
    raise exception 'Polls require between 2 and 10 options' using errcode = '22023';
  end if;

  if jsonb_array_length(p_options) < 2
     or jsonb_array_length(p_options) > 10 then
    raise exception 'Polls require between 2 and 10 options' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_options) as option_item(value)
    where jsonb_typeof(option_item.value) <> 'string'
       or char_length(btrim(option_item.value #>> '{}')) < 1
       or char_length(option_item.value #>> '{}') > 80
  ) then
    raise exception 'Each poll option must contain between 1 and 80 characters' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(to_jsonb(trimmed.option_text) order by trimmed.ordinality), '[]'::jsonb)
    into v_options
  from (
    select distinct on (lower(btrim(option_item.value #>> '{}')))
      btrim(option_item.value #>> '{}') as option_text,
      option_item.ordinality
    from jsonb_array_elements(p_options) with ordinality as option_item(value, ordinality)
    order by lower(btrim(option_item.value #>> '{}')), option_item.ordinality
  ) as trimmed;

  if jsonb_array_length(v_options) <> jsonb_array_length(p_options) then
    raise exception 'Poll options must be unique' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.community_channels as channel
    where channel.id = p_channel_id
      and channel.is_archived = false
      and channel.is_read_only = false
      and private.can_access_community_space(channel.space_id)
      and private.has_space_permission(channel.space_id, 'view_channels')
      and private.has_space_permission(channel.space_id, 'send_messages')
      and (channel.is_private = false or private.can_view_private_community_channel(channel.space_id))
  ) then
    raise exception 'You cannot publish in this channel' using errcode = '42501';
  end if;

  insert into public.community_messages(channel_id, author_id, body)
  values (p_channel_id, v_actor, btrim(p_question))
  returning id into v_message_id;

  insert into public.community_message_polls(
    message_id, channel_id, author_id, options, vote_counts, expires_at, allow_multiple
  )
  values (
    v_message_id,
    p_channel_id,
    v_actor,
    v_options,
    (select jsonb_agg(jsonb_build_object('option_index', indices.option_index, 'votes', 0) order by indices.option_index)
       from generate_series(0, jsonb_array_length(v_options) - 1) as indices(option_index)),
    now() + make_interval(hours => p_duration_hours),
    coalesce(p_allow_multiple, false)
  )
  returning id into v_poll_id;

  return query select v_message_id, v_poll_id;
end;
$function$;

revoke all on function public.create_community_message_poll(uuid, text, jsonb, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.create_community_message_poll(uuid, text, jsonb, integer, boolean)
  to authenticated;

create or replace function public.vote_community_message_poll(
  p_poll_id uuid,
  p_option_indices integer[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_poll public.community_message_polls%rowtype;
  v_counts jsonb;
  v_total_voters integer;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select poll.*
    into v_poll
  from public.community_message_polls as poll
  join public.community_messages as parent_message on parent_message.id = poll.message_id
  join public.community_channels as channel on channel.id = poll.channel_id
  where poll.id = p_poll_id
    and parent_message.channel_id = poll.channel_id
    and channel.is_archived = false
    and private.can_access_community_space(channel.space_id)
    and private.has_space_permission(channel.space_id, 'view_channels')
    and (channel.is_private = false or private.can_view_private_community_channel(channel.space_id))
  for update of poll;

  if not found then
    raise exception 'Poll is unavailable' using errcode = '42501';
  end if;

  if v_poll.expires_at <= now() then
    raise exception 'This poll has closed' using errcode = 'P0001';
  end if;

  if p_option_indices is null
     or cardinality(p_option_indices) > jsonb_array_length(v_poll.options)
     or (cardinality(p_option_indices) > 0 and not v_poll.allow_multiple and cardinality(p_option_indices) <> 1)
     or exists (
       select 1 from unnest(p_option_indices) as selected(option_index)
       where selected.option_index is null
          or selected.option_index < 0
          or selected.option_index >= jsonb_array_length(v_poll.options)
     )
     or cardinality(p_option_indices) <> (
       select count(distinct selected.option_index) from unnest(p_option_indices) as selected(option_index)
     ) then
    raise exception 'Invalid poll selection' using errcode = '22023';
  end if;

  delete from public.community_message_poll_votes
  where poll_id = p_poll_id and user_id = v_actor;

  insert into public.community_message_poll_votes(poll_id, user_id, option_index)
  select p_poll_id, v_actor, selected.option_index
  from unnest(p_option_indices) as selected(option_index);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'option_index', counts.option_index,
        'votes', counts.vote_count
      ) order by counts.option_index
    ),
    '[]'::jsonb
  )
  into v_counts
  from (
    select option_index.option_index, count(vote.option_index)::integer as vote_count
    from generate_series(0, jsonb_array_length(v_poll.options) - 1) as option_index(option_index)
    left join public.community_message_poll_votes as vote
      on vote.poll_id = p_poll_id and vote.option_index = option_index.option_index
    group by option_index.option_index
  ) as counts;

  select count(distinct user_id)::integer
    into v_total_voters
  from public.community_message_poll_votes
  where poll_id = p_poll_id;

  update public.community_message_polls
  set vote_counts = v_counts,
      total_voters = v_total_voters
  where id = p_poll_id;

  return jsonb_build_object(
    'vote_counts', v_counts,
    'total_voters', v_total_voters
  );
end;
$function$;

revoke all on function public.vote_community_message_poll(uuid, integer[])
  from public, anon, authenticated;
grant execute on function public.vote_community_message_poll(uuid, integer[])
  to authenticated;
;

-- Keep poll voting behind MIGUEL's PostgreSQL-backed new-account hold.
-- UI disabling is useful feedback; this SECURITY DEFINER function is the
-- authoritative boundary for direct RPC clients.
begin;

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
  v_account_created_at timestamptz;
  v_staff boolean := false;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if private.is_community_enabled()
     and exists (
       select 1
       from private.community_miguel_incidents incident
       where incident.incident_key = 'join_raid'
         and incident.status = 'active'
         and incident.expires_at > clock_timestamp()
     ) then
    select users.created_at
      into v_account_created_at
    from auth.users users
    where users.id = v_actor;

    select exists (
      select 1
      from public.community_member_roles member_role
      where member_role.user_id = v_actor
        and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
    ) into v_staff;

    if not v_staff
       and v_account_created_at is not null
       and v_account_created_at >= clock_timestamp() - interval '20 minutes' then
      raise exception using
        errcode = 'P0001',
        message = 'MIGUEL_RAID_NEW_MEMBER_HOLD';
    end if;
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
     or cardinality(p_option_indices) < 1
     or cardinality(p_option_indices) > jsonb_array_length(v_poll.options)
     or (not v_poll.allow_multiple and cardinality(p_option_indices) <> 1)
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

  if v_poll.allow_multiple and exists (
    select 1
    from public.community_message_poll_votes as existing_vote
    where existing_vote.poll_id = p_poll_id
      and existing_vote.user_id = v_actor
      and not (existing_vote.option_index = any(p_option_indices))
  ) then
    raise exception 'Poll votes cannot be removed' using errcode = '22023';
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

comment on function public.vote_community_message_poll(uuid, integer[]) is
  'Poll voting rechecks the private MIGUEL new-account raid hold server-side before accepting a vote; browser-only control disabling is not trusted.';

commit;

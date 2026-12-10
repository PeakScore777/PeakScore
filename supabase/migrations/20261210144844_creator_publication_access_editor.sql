-- Keep access changes inside a server-side owner-checked function.
-- Client roles intentionally do not receive direct UPDATE permission on access_type:
-- moving content to Premium must also send an already-published item to commercial review.

create or replace function private.update_creator_publication_details(
  p_content_id uuid,
  p_title text,
  p_description text,
  p_visibility text,
  p_access_type text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_next_status text;
  v_next_visibility text := p_visibility;
  v_next_published_at timestamptz;
  v_next_scheduled_at timestamptz;
  v_next_commercial_approved boolean;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_access_type is null or p_access_type not in ('free', 'premium') then
    raise exception 'invalid_creator_access_type' using errcode = '22023';
  end if;

  if p_visibility is null or p_visibility not in ('private', 'unlisted', 'public') then
    raise exception 'invalid_creator_visibility' using errcode = '22023';
  end if;

  if p_title is null or char_length(pg_catalog.btrim(p_title)) not between 3 and 100 then
    raise exception 'invalid_creator_title' using errcode = '22023';
  end if;

  if p_description is null or char_length(pg_catalog.btrim(p_description)) not between 3 and 5000 then
    raise exception 'invalid_creator_description' using errcode = '22023';
  end if;

  select *
    into v_content
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
  for update;

  if not found then
    raise exception 'creator_content_not_owned' using errcode = '42501';
  end if;

  -- Pending-review and private records keep their visibility locked, as in Creator Studio.
  if v_content.publication_status in ('pending_review', 'private')
     and p_visibility is distinct from v_content.visibility then
    raise exception 'creator_visibility_locked' using errcode = '22023';
  end if;

  v_next_status := v_content.publication_status;
  v_next_published_at := v_content.published_at;
  v_next_scheduled_at := v_content.scheduled_at;
  v_next_commercial_approved := v_content.commercial_approved;

  if p_access_type is distinct from v_content.access_type then
    -- A Premium transition must never leave a free publication visible to students.
    if p_access_type = 'premium' then
      v_next_commercial_approved := false;
      v_next_scheduled_at := null;

      if p_visibility = 'private' then
        if v_content.publication_status in ('published', 'scheduled') then
          v_next_status := 'private';
        end if;
        v_next_visibility := 'private';
        v_next_published_at := null;
      elsif v_content.publication_status in ('published', 'scheduled', 'pending_review') then
        v_next_status := 'pending_review';
        v_next_visibility := 'public';
        v_next_published_at := null;
      end if;
    else
      -- Removing Premium removes the commercial gate. A Premium item already in
      -- commercial review can become free using its saved public/unlisted visibility.
      v_next_commercial_approved := false;
      if v_content.publication_status = 'pending_review' then
        if v_next_visibility in ('public', 'unlisted') then
          v_next_status := 'published';
          v_next_published_at := pg_catalog.now();
        else
          v_next_status := 'private';
          v_next_published_at := null;
        end if;
        v_next_scheduled_at := null;
      end if;
    end if;
  end if;

  update public.creator_contents
    set title = pg_catalog.btrim(p_title),
        description = pg_catalog.btrim(p_description),
        visibility = v_next_visibility,
        access_type = p_access_type,
        price_band = case when p_access_type = 'free' then null else price_band end,
        publication_status = v_next_status,
        commercial_approved = v_next_commercial_approved,
        published_at = v_next_published_at,
        scheduled_at = v_next_scheduled_at,
        updated_at = pg_catalog.now()
  where id = v_content.id
    and owner_id = v_user;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'access_type', p_access_type,
    'visibility', v_next_visibility,
    'publication_status', v_next_status,
    'published_at', v_next_published_at,
    'scheduled_at', v_next_scheduled_at
  );
end;
$$;

revoke all on function private.update_creator_publication_details(uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function private.update_creator_publication_details(uuid, text, text, text, text)
  to authenticated;

create or replace function public.update_creator_publication_details(
  p_content_id uuid,
  p_title text,
  p_description text,
  p_visibility text,
  p_access_type text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.update_creator_publication_details(
    p_content_id,
    p_title,
    p_description,
    p_visibility,
    p_access_type
  );
$$;

revoke all on function public.update_creator_publication_details(uuid, text, text, text, text)
  from public, anon;
grant execute on function public.update_creator_publication_details(uuid, text, text, text, text)
  to authenticated;

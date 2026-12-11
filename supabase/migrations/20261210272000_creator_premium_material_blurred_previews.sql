-- Allow safe, blurred preview images for Premium PDF materials.
-- Original Premium material files remain private in creator-content storage.

drop policy if exists creator_premium_preview_upload_owner on storage.objects;

create policy creator_premium_preview_upload_owner
on storage.objects for insert to authenticated
with check (
  bucket_id = 'creator-public-thumbnails'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[3] = 'premium-preview'
  and exists (
    select 1
    from public.creator_contents c
    where c.id::text = (storage.foldername(name))[2]
      and c.owner_id = (select auth.uid())
      and c.content_type in ('course', 'material')
      and c.access_type = 'premium'
  )
);

create or replace function private.set_creator_premium_preview_path(
  p_content_id uuid,
  p_preview_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_content
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
    and c.content_type in ('course', 'material')
    and c.access_type = 'premium'
  for update;

  if not found then
    raise exception 'creator_content_not_owned' using errcode = '42501';
  end if;

  if p_preview_path is not null then
    if p_preview_path !~ ('^' || v_user::text || '/' || p_content_id::text || '/premium-preview/[A-Za-z0-9-]+[.]webp$') then
      raise exception 'invalid_premium_preview_path' using errcode = '22023';
    end if;

    if not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'creator-public-thumbnails'
        and o.name = p_preview_path
    ) then
      raise exception 'premium_preview_file_not_uploaded' using errcode = '22023';
    end if;
  end if;

  update public.creator_contents
    set premium_preview_path = p_preview_path,
        updated_at = pg_catalog.now()
  where id = p_content_id
    and owner_id = v_user;

  return pg_catalog.jsonb_build_object(
    'content_id', p_content_id,
    'premium_preview_path', p_preview_path
  );
end;
$$;

revoke all on function private.set_creator_premium_preview_path(uuid, text)
  from public, anon, authenticated;
grant execute on function private.set_creator_premium_preview_path(uuid, text)
  to authenticated;

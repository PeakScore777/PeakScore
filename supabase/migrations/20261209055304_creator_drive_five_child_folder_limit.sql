-- Limit each folder to five direct child folders at every level.
-- Main/root folders remain unlimited; the limit applies to minicarpeta.
create or replace function public.validate_creator_drive_folder_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_parent_owner uuid;
  v_would_create_cycle boolean := false;
  v_child_count integer := 0;
begin
  if new.parent_id is null then
    return new;
  end if;

  if new.parent_id = new.id then
    raise exception 'creator_drive_folder_cannot_parent_itself'
      using errcode = '22023';
  end if;

  -- Lock the parent row so two concurrent requests cannot both create
  -- the fifth child folder at the same time.
  perform 1
  from public.creator_drive_folders f
  where f.id = new.parent_id
    and f.owner_id = new.owner_id
  for update;

  if not found then
    raise exception 'creator_drive_parent_folder_not_owned'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' or old.parent_id is distinct from new.parent_id then
    select count(*)::integer
    into v_child_count
    from public.creator_drive_folders f
    where f.owner_id = new.owner_id
      and f.parent_id = new.parent_id
      and f.id <> new.id;

    if v_child_count >= 5 then
      raise exception 'creator_drive_max_five_child_folders'
        using errcode = '23514';
    end if;
  end if;

  with recursive parent_chain(id, parent_id) as (
    select f.id, f.parent_id
    from public.creator_drive_folders f
    where f.id = new.parent_id
      and f.owner_id = new.owner_id

    union all

    select parent.id, parent.parent_id
    from public.creator_drive_folders parent
    join parent_chain chain on parent.id = chain.parent_id
    where parent.owner_id = new.owner_id
  )
  select exists (
    select 1
    from parent_chain
    where id = new.id
  )
  into v_would_create_cycle;

  if v_would_create_cycle then
    raise exception 'creator_drive_folder_cycle_not_allowed'
      using errcode = '22023';
  end if;

  return new;
end;
$function$;

revoke all on function public.validate_creator_drive_folder_parent()
  from public, anon, authenticated;

comment on function public.validate_creator_drive_folder_parent() is
  'Validates owner, prevents folder cycles, and limits each parent folder to five direct child folders.';
;

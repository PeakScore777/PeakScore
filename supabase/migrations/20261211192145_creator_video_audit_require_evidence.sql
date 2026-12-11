create or replace function private.review_creator_video_human_audit(
  p_audit_id uuid,
  p_admin_id uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_audit public.creator_video_human_audits%rowtype;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_admin_id is null or not exists (
    select 1 from public.profiles profile
    where profile.id = p_admin_id and profile.role = 'admin'
  ) then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  if p_action is null or p_action not in ('clear', 'takedown') then
    raise exception 'invalid_creator_video_audit_action' using errcode = '22023';
  end if;

  if p_note is null or char_length(pg_catalog.btrim(p_note)) < 10 then
    raise exception 'creator_video_audit_evidence_required' using errcode = '22023';
  end if;

  if char_length(p_note) > 1000 then
    raise exception 'creator_video_audit_note_too_long' using errcode = '22023';
  end if;

  select *
    into v_audit
  from public.creator_video_human_audits audit
  where audit.id = p_audit_id
  for update;

  if not found or v_audit.status <> 'pending' then
    raise exception 'creator_video_audit_not_pending' using errcode = 'P0002';
  end if;

  update public.creator_video_human_audits
    set status = case when p_action = 'clear' then 'cleared' else 'taken_down' end,
        reviewed_at = pg_catalog.now(),
        reviewer_id = p_admin_id,
        reviewer_note = nullif(pg_catalog.btrim(coalesce(p_note, '')), '')
  where id = p_audit_id;

  if p_action = 'takedown' then
    update public.creator_contents
      set publication_status = 'rejected',
          visibility = 'private',
          published_at = null,
          updated_at = pg_catalog.now()
    where id = v_audit.content_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'audit_id', p_audit_id,
    'content_id', v_audit.content_id,
    'status', case when p_action = 'clear' then 'cleared' else 'taken_down' end
  );
end;
$function$;

comment on function private.review_creator_video_human_audit(uuid, uuid, text, text) is
  'Admin-only post-publication rights audit. A reviewer must record the license, permission or evidence checked before clearing or taking down a video.';

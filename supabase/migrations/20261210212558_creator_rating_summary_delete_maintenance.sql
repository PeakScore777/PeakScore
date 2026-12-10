create or replace function private.refresh_creator_rating_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_creator_id uuid;
  v_count integer;
  v_students integer;
  v_videos integer;
  v_average numeric(4,2);
  v_verified boolean;
begin
  v_creator_id := case when tg_op = 'DELETE' then old.creator_id else new.creator_id end;

  select
    count(*)::integer,
    count(distinct r.student_id)::integer,
    count(distinct r.content_id)::integer,
    coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(4,2)
  into v_count, v_students, v_videos, v_average
  from public.creator_content_ratings r
  where r.creator_id = v_creator_id;

  v_verified :=
    v_average >= 4.5
    and v_count >= 120
    and v_students >= 80
    and v_videos >= 20;

  update public.profiles p
  set creator_rating_avg = v_average,
      creator_rating_count = v_count,
      creator_rating_students_count = v_students,
      creator_rating_videos_count = v_videos,
      creator_is_verified = v_verified,
      creator_verified_at = case
        when v_verified then coalesce(p.creator_verified_at, clock_timestamp())
        else null
      end
  where p.id = v_creator_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

drop trigger if exists creator_content_ratings_refresh_summary
  on public.creator_content_ratings;

create trigger creator_content_ratings_refresh_summary
after insert or delete on public.creator_content_ratings
for each row execute function private.refresh_creator_rating_summary();

revoke all on function private.refresh_creator_rating_summary()
  from public, anon, authenticated;

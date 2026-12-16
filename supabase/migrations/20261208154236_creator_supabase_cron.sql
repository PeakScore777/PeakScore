-- Run scheduled Creator releases from Supabase itself.
-- The job is owned by postgres and calls a function that only releases due
-- free content. It does not rely on Vercel deployment or project secrets.

do $$
declare
  v_existing_job_id bigint;
begin
  select jobid
    into v_existing_job_id
  from cron.job
  where jobname = 'creator-publish-due';

  if v_existing_job_id is not null then
    perform cron.unschedule(v_existing_job_id);
  end if;

  perform cron.schedule(
    'creator-publish-due',
    '* * * * *',
    'select public.publish_due_creator_contents();'
  );
end;
$$;

comment on function public.publish_due_creator_contents() is
  'Called by Supabase pg_cron every minute. Publishes only due, validated, free Creator content with public or unlisted visibility.';
;

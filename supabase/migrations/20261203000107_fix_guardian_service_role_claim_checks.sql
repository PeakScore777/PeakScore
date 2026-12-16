begin;

-- Supabase's current opaque sb_secret API keys are translated to a signed
-- service_role JWT by the API gateway. auth.jwt() reads its role claim.
-- Keep the legacy setting as a backward-compatible fallback for old clients.
do $migration$
declare
  v_signature text;
  v_function regprocedure;
  v_definition text;
  v_old_guard constant text :=
    'if coalesce(current_setting(''request.jwt.claim.role'', true), '''') <> ''service_role'' then';
  v_new_guard constant text :=
    'if coalesce(nullif(auth.jwt() ->> ''role'', ''''), nullif(current_setting(''request.jwt.claim.role'', true), ''''), '''') <> ''service_role'' then';
  v_signatures constant text[] := array[
    'public.consume_keruv_gemini_budget()',
    'public.consume_rafael_gemini_budget()',
    'public.moderate_community_meeting_message(uuid,uuid,uuid,text)',
    'public.record_community_meeting_moderation_attempt(uuid,uuid,uuid,text,text)',
    'public.register_keruv_blocked_attempt(uuid,uuid,uuid,text,text)',
    'public.register_rafael_gemini_signal(uuid,uuid,uuid,text,text,numeric)',
    'public.register_rafael_meeting_gemini_signal(uuid,uuid,uuid,uuid,text,text)'
  ];
begin
  foreach v_signature in array v_signatures loop
    v_function := to_regprocedure(v_signature);
    if v_function is null then
      raise exception 'Required guardian function is missing: %', v_signature;
    end if;

    v_definition := pg_get_functiondef(v_function);
    if strpos(v_definition, v_old_guard) = 0 then
      raise exception 'Expected service-role guard was not found in %', v_signature;
    end if;

    execute replace(v_definition, v_old_guard, v_new_guard);
  end loop;
end;
$migration$;

comment on function public.moderate_community_meeting_message(uuid,uuid,uuid,text) is
  'Server-only meeting moderation. Accepts service_role from auth.jwt() and retains the legacy claim fallback.';

commit;;

begin;

-- Meeting chat uses a separate message table, so it does not inherit the
-- community_messages triggers. This classifier mirrors the social-channel
-- sexual-term and three-message burst rules without flagging academic context.
create or replace function private.rafael_classify_community_meeting_message(
  p_text text,
  p_is_social_channel boolean,
  p_recent_bodies text[]
)
returns table(category text, severity text, label text, cleanup_sexual_burst boolean)
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_category text;
  v_severity text;
  v_label text;
  v_body text := coalesce(p_text, '');
  v_normalized text;
  v_is_educational boolean := false;
  v_has_sexual_term boolean := false;
  v_recent_sexual_term_count integer := 0;
begin
  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(v_body) classification
  limit 1;

  if v_category is not null then
    return query select v_category, v_severity, v_label, false;
    return;
  end if;

  v_normalized := btrim(regexp_replace(
    lower(regexp_replace(
      translate(v_body, 'áéíóúüñ', 'aeiouun'),
      '[^a-z0-9]+', ' ', 'g'
    )),
    '[[:space:]]+', ' ', 'g'
  ));
  v_is_educational := v_normalized ~
    '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)';

  -- Every meeting composer is a group-chat surface, irrespective of the voice channel slug.
  -- Apply the isolated-term rules to all meetings while keeping academic exceptions.
  if not v_is_educational then
    if v_normalized in (
      'culo','culos','verga','vergas','pija','pijas','chimba','chimbas',
      'monda','mondas','panocha','panochas','mierda','carajo','puta',
      'puto','putas','putos','hpta','hdp','fuck','fucking','shit',
      'bitch','whore','asshole','gonorrea','hijueputa'
    ) then
      return query select
        'vulgarity'::text,
        'moderate'::text,
        'Expresión vulgar u obscena aislada en un canal social'::text,
        false;
      return;
    elsif v_normalized in (
      'pene','penes','vagina','vaginas','vulva','vulvas','genitales',
      'senos','teta','tetas','ano','nudes','pack','packs','porno','pornografia'
    ) then
      return query select
        'sexual_harassment'::text,
        'moderate'::text,
        'Término sexual explícito aislado fuera de contexto educativo'::text,
        false;
      return;
    end if;
  end if;

  if not v_is_educational then
    select exists (
      select 1
      from regexp_split_to_table(v_normalized, '[[:space:]]+') as current_token(token)
      where current_token.token in (
        'sexo','sexual','pene','tetas','culo','culos','culero','culera','monda','mondas',
        'ano','verga','pija','chimba','panocha','panochas',
        'vagina','vaginas','vulva','vulvas','genitales','senos','nudes','pack',
        'desnudo','desnudos','porno','pornografia','anal','oral'
      )
    ) into v_has_sexual_term;

    if v_has_sexual_term then
      select count(*)::integer
        into v_recent_sexual_term_count
      from unnest(coalesce(p_recent_bodies, array[]::text[])) as recent(body)
      where btrim(regexp_replace(
          lower(regexp_replace(
            translate(coalesce(recent.body, ''), 'áéíóúüñ', 'aeiouun'),
            '[^a-z0-9]+', ' ', 'g'
          )),
          '[[:space:]]+', ' ', 'g'
        )) !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)'
        and exists (
          select 1
          from regexp_split_to_table(
            btrim(regexp_replace(
              lower(regexp_replace(
                translate(coalesce(recent.body, ''), 'áéíóúüñ', 'aeiouun'),
                '[^a-z0-9]+', ' ', 'g'
              )),
              '[[:space:]]+', ' ', 'g'
            )),
            '[[:space:]]+'
          ) as prior_token(token)
          where prior_token.token in (
            'sexo','sexual','pene','tetas','culo','culos','culero','culera','monda','mondas',
            'ano','verga','pija','chimba','panocha','panochas',
            'vagina','vaginas','vulva','vulvas','genitales','senos','nudes','pack',
            'desnudo','desnudos','porno','pornografia','anal','oral'
          )
        );

      if v_recent_sexual_term_count + 1 >= 3 then
        return query select
          'sexual_harassment'::text,
          'moderate'::text,
          'Secuencia de tres o más mensajes con contenido sexual explícito en un chat social'::text,
          true;
        return;
      end if;
    end if;
  end if;

  return;
end;
$function$;

revoke all on function private.rafael_classify_community_meeting_message(text,boolean,text[])
  from public, anon, authenticated, service_role;

commit;
;

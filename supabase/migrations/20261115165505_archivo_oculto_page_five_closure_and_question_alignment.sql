update public.game_questions q
set display_order = case
  when q.clue like 'En la fotografía de la estación ferroviaria%' then 1
  when q.clue like 'Al comparar el registro de equipajes%' then 2
  else q.display_order
end
where q.passage_id in (
  select p.id from public.game_reading_passages p
  where p.game_key = 'archivo-oculto' and p.title = 'El caso de las 9:17'
);

update public.game_evidence_assets e
set display_after_paragraph = 3
where e.title = 'Declaración del encargado'
  and e.passage_id in (
    select p.id from public.game_reading_passages p
    where p.game_key = 'archivo-oculto' and p.title = 'El caso de las 9:17'
  );

update public.game_reading_passages p
set content_blocks =
  jsonb_set(
    p.content_blocks,
    '{4,text}',
    to_jsonb(
      'El caso demuestra que reconstruir un acontecimiento histórico exige comparar fuentes y no depender de una sola versión. La fotografía aporta información visual; el testimonio, una perspectiva personal; y los documentos, datos que pueden contrastarse. Cada fuente tiene posibilidades y límites. Por eso, la investigación no consiste en decidir rápidamente quién miente, sino en establecer qué evidencias respaldan cada afirmación y cuáles aún necesitan verificarse.'::text
    ),
    false
  )
  || jsonb_build_array(
    jsonb_build_object(
      'type', 'paragraph'::text,
      'text', 'Para evaluar el expediente conviene distinguir entre lo que cada fuente muestra y lo que permite concluir. La fotografía registra la apariencia del lugar y la hora visible en el reloj; el libro de equipajes deja constancia de un traslado; la declaración recoge la versión del encargado. Al contrastarlas se puede reconocer una inconsistencia, pero no identificar automáticamente a quien movió la maleta ni a quien hizo desaparecer el libro de pasajeros. Una conclusión responsable debe señalar qué está respaldado y qué sigue siendo una hipótesis pendiente de verificación.'::text
    )
  )
where p.game_key = 'archivo-oculto'
  and p.title = 'El caso de las 9:17'
  and jsonb_array_length(p.content_blocks) = 5
  and p.content_blocks->4->>'text' like 'El caso demuestra que reconstruir%'
  and not exists (
    select 1
    from jsonb_array_elements(p.content_blocks) block
    where block->>'text' like 'Para evaluar el expediente conviene distinguir%'
  );;

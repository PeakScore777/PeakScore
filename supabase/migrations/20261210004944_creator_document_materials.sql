-- Model uploaded documents as a distinct material kind. Documents do not
-- require a description or an additional ICFES topic; their title and subject
-- are the only human-entered metadata.
alter table public.creator_contents
  drop constraint if exists creator_contents_description_check;

alter table public.creator_contents
  add constraint creator_contents_description_check
  check (
    (
      content_type = 'material'
      and material_type = 'Documento'
      and description = ''
    )
    or char_length(btrim(description)) between 3 and 5000
  );

alter table public.creator_contents
  drop constraint if exists creator_contents_type_details;

alter table public.creator_contents
  add constraint creator_contents_type_details
  check (
    (
      content_type = 'course'
      and course_name is not null
      and char_length(btrim(course_name)) between 3 and 120
      and material_type is null
      and material_topic is null
    )
    or
    (
      content_type = 'material'
      and course_name is null
      and (
        (
          material_type is not null
          and material_type in (
            'Guía de estudio',
            'Taller de ejercicios',
            'Simulacro ICFES',
            'Resumen',
            'Banco de preguntas',
            'Otro'
          )
          and material_topic is not null
          and char_length(btrim(material_topic)) between 2 and 160
        )
        or
        (
          material_type = 'Documento'
          and material_topic is null
        )
      )
    )
  );

-- Premium creator content no longer requires a proposed price band at upload time.
-- Keep the nullable column so previously stored proposals remain compatible.
alter table public.creator_contents
  drop constraint if exists creator_contents_price_band;

alter table public.creator_contents
  add constraint creator_contents_price_band
  check (
    (access_type = 'free' and price_band is null)
    or (
      access_type = 'premium'
      and (
        price_band is null
        or price_band in ('Inicial', 'Básica', 'Intermedia', 'Avanzada', 'Especializada')
      )
    )
  );

-- Index the buyer FK so profile lookups/deletes do not scan every purchased clan plot.
create index if not exists el_clan_terrenos_comprador_idx
  on public.el_clan_terrenos (comprador);

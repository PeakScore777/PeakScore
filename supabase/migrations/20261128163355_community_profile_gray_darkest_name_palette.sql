-- The profile palette no longer offers pure black or near-black neutral swatches.
-- Gray is now the darkest neutral option; normalize existing selections first.

update public.community_member_profiles
set display_name_color = 'gray'
where display_name_color in ('black', 'charcoal', 'graphite', 'slate', 'navy', 'midnight');

alter table public.community_member_profiles
  drop constraint if exists community_member_profiles_display_name_color_check;

alter table public.community_member_profiles
  add constraint community_member_profiles_display_name_color_check
  check (
    display_name_color = any (array[
      'default',
      'pink',
      'green',
      'blue',
      'purple',
      'magenta',
      'red',
      'gold',
      'coral',
      'salmon',
      'orange',
      'amber',
      'yellow',
      'lime',
      'emerald',
      'mint',
      'teal',
      'cyan',
      'sky',
      'ice',
      'indigo',
      'violet',
      'lavender',
      'fuchsia',
      'plum',
      'crimson',
      'peach',
      'periwinkle',
      'orchid',
      'silver',
      'white',
      'gray',
      'brown',
      'cream',
      'custom-gradient'
    ]::text[])
  );
;

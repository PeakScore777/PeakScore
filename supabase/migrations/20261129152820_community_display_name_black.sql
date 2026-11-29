-- Add pure black to the supported solid display-name palette.
-- Keep the constraint aligned with the editor and profile API allow-list.

alter table public.community_member_profiles
  drop constraint if exists community_member_profiles_display_name_color_check;

alter table public.community_member_profiles
  add constraint community_member_profiles_display_name_color_check
  check (
    display_name_color = any (array[
      'default', 'pink', 'green', 'blue', 'purple', 'magenta', 'red', 'gold',
      'coral', 'salmon', 'orange', 'amber', 'yellow', 'lime', 'emerald', 'mint',
      'teal', 'cyan', 'sky', 'ice', 'indigo', 'violet', 'lavender', 'fuchsia',
      'plum', 'crimson', 'peach', 'periwinkle', 'orchid', 'silver', 'white',
      'black', 'gray', 'brown', 'cream', 'custom-gradient'
    ]::text[])
  );

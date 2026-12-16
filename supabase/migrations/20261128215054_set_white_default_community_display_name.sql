-- New community members start with a white display name.
-- Existing members' chosen display_name_color values are intentionally preserved.
alter table public.community_member_profiles
  alter column display_name_color set default 'white';;

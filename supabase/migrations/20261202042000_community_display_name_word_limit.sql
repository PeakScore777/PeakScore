-- Community display names may use up to eleven words.
-- Keep a conservative character ceiling as a second guard against oversized labels.
alter table public.community_member_profiles
  drop constraint if exists community_member_profiles_display_name_length;

alter table public.community_member_profiles
  add constraint community_member_profiles_display_name_length
  check (
    char_length(btrim(display_name)) between 2 and 256
    and cardinality(regexp_split_to_array(btrim(display_name), '[[:space:]]+')) <= 11
  );

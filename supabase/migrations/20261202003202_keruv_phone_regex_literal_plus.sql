begin;

-- PostgreSQL ARE treats an escaped plus as a quantifier, not a literal plus sign.
-- Use [+] so country-code patterns require an actual leading plus or 00.
create or replace function private.keruv_guard_phone_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_text text := lower(coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, ''));
begin
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := translate(v_text, '０１２３４５６７８９', '0123456789');
  v_text := translate(v_text, '٠١٢٣٤٥٦٧٨٩', '0123456789');

  -- Colombian mobile: 3 plus nine more digits, optional +57 / 0057.
  if v_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?3([[:space:].()/-]*[0-9]){9}([^0-9]|$)'
     -- Colombian fixed lines: 601-608 followed by seven digits.
     or v_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?60[1245678]([[:space:].()/-]*[0-9]){7}([^0-9]|$)' then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_PHONE_NUMBER';
  end if;

  -- International numbers require an explicit + / 00 country prefix and
  -- 8-13 national digits. Ordinary years and academic numbers are not blocked.
  if v_text ~ '(^|[^0-9])([+]|00)[0-9]{1,3}([[:space:].()/-]*[0-9]){8,13}([^0-9]|$)' then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_PHONE_NUMBER';
  end if;

  return new;
end;
$function$;

comment on function private.keruv_guard_phone_number() is
  'KÉRUV blocks Colombian mobile and fixed-line numbers and explicitly country-prefixed international phone numbers in community message bodies and image alt text, including edits. Literal plus prefixes use PostgreSQL character class syntax to avoid false positives.';

commit;

-- Community chat is image-only. Documents are not part of the chat attachment surface.
alter table public.community_messages
  drop constraint if exists community_messages_attachment_path_check,
  drop constraint if exists community_messages_attachment_mime_type_check;

alter table public.community_messages
  add constraint community_messages_attachment_path_check
    check (
      attachment_path is null
      or (
        attachment_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$'
        and split_part(attachment_path, '/', 1) = author_id::text
      )
    ),
  add constraint community_messages_attachment_mime_type_check
    check (
      attachment_mime_type is null
      or attachment_mime_type = any (array[
        'image/png','image/jpeg','image/webp'
      ]::text[])
    );

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png','image/jpeg','image/webp']::text[]
where id = 'community-attachments';

comment on table public.community_message_polls is
  'Founder-authored polls rendered in the same channel timeline as their parent community message.';
;

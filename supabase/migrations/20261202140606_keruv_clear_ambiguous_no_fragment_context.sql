begin;

delete from private.community_keruv_blocked_message_context
where normalized_body = 'no';

comment on table private.community_keruv_blocked_message_context is
  'Short-lived private KÉRUV context of incomplete wordplay prefixes only. Ambiguous standalone fragments such as "no" are never retained.';

commit;
;

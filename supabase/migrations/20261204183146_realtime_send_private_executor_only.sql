begin;
revoke all privileges on function realtime.send(jsonb, text, text, boolean) from public;
revoke all privileges on function realtime.send(jsonb, text, text, boolean) from anon, authenticated;
grant execute on function realtime.send(jsonb, text, text, boolean) to postgres;
commit;;

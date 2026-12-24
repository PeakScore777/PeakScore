-- Defense in depth: the admin test-mode configuration is writable only through trusted server-side code.
ALTER TABLE private.el_clan_admin_modos ENABLE ROW LEVEL SECURITY;

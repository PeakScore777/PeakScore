import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [
  migration,
  livePage,
  socialProfiles,
  communityPage,
  realtimeBroadcastMigration,
  accessRevocationMigration,
  presenceRevocationMigration,
  globalSpaceRestrictionMigration,
  revokeExcessClientTablePrivilegesMigration,
  globalRoleAccessEventsMigration,
] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261121014000_harden_community_live_session_ownership_and_definer_paths.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/en-vivo/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261121020000_community_independent_member_profiles.sql", import.meta.url), "utf8"),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204175942_community_realtime_broadcast_authorization.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204180308_community_access_revocation_event_stream.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204180555_community_presence_and_space_permission_revocation.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204183650_community_global_restriction_all_spaces.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204185404_revoke_excess_client_table_privileges.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261204184359_community_global_role_access_events.sql", import.meta.url), "utf8"),
]);

testCase("live-session updates retain host ownership after the update", () => {
  assert.match(
    migration,
    /create policy community_live_sessions_update_owner_scheduled[\s\S]*?for update to authenticated[\s\S]*?using\s*\([\s\S]*?host_id\s*=\s*\(select auth\.uid\(\)\)[\s\S]*?with check\s*\([\s\S]*?host_id\s*=\s*\(select auth\.uid\(\)\)/i,
  );
  assert.match(
    migration,
    /with check\s*\([\s\S]*?role_key\s*=\s*'profesor'/i,
  );
  assert.match(
    migration,
    /host_id, status and provider_room_name remain non-updatable by clients/i,
  );
  assert.doesNotMatch(
    migration,
    /grant\s+update\s+on\s+public\.community_live_sessions/i,
  );
});

testCase("SECURITY DEFINER functions use an empty execution search path", () => {
  assert.match(
    migration,
    /alter function public\.ensure_current_user_season\(\)\s+set search_path to ''/i,
  );
  assert.match(
    migration,
    /alter function public\.sync_community_public_profile\(\)\s+set search_path to ''/i,
  );
});


testCase("live session hosts use the independent community identity, not the game profile", () => {
  assert.match(livePage, /from\("community_member_profiles"\)/);
  assert.match(livePage, /display_name,avatar_path/);
  assert.match(livePage, /community-profile-avatars/);
  assert.doesNotMatch(livePage, /community_public_profiles/);
  assert.match(livePage, /from\("profiles"\)\s*\.select\("role"\)\.eq\("id", user\.id\)/);
  assert.match(socialProfiles, /create table if not exists public\.community_member_profiles/);
});


testCase("live schedule never claims a media stream exists before a real room provider is connected", () => {
  assert.match(livePage, /Evento en curso/);
  assert.match(livePage, /Sala multimedia pendiente/);
  assert.match(livePage, /La emisión de cámara, micrófono y pantalla se activará cuando se conecte LiveKit/);
  assert.doesNotMatch(livePage, /Transmisión activa/);
  assert.doesNotMatch(livePage, /Acceso protegido/);
});


testCase("live schedule details are available without exposing provider credentials or pretending to join", () => {
  assert.match(livePage, /Ver detalles/);
  assert.match(livePage, /community-live-detail-dialog/);
  assert.match(livePage, /aria-modal="true"/);
  assert.match(livePage, /Sala multimedia todavía no habilitada/);
  assert.match(livePage, /No necesitas conceder permisos del dispositivo todavía/);
  assert.doesNotMatch(livePage, /provider_room_name|access_token|LIVEKIT_API_SECRET/);
});



testCase("typing broadcasts require current channel view and send permissions", () => {
  assert.match(realtimeBroadcastMigration, /create policy community_chat_typing_broadcast_read[\s\S]*?for select[\s\S]*?private\.has_space_permission\(channel\.space_id, 'view_channels'\)/i);
  assert.match(realtimeBroadcastMigration, /create policy community_chat_typing_broadcast_send[\s\S]*?for insert[\s\S]*?private\.has_space_permission\(channel\.space_id, 'view_channels'\)[\s\S]*?private\.has_space_permission\(channel\.space_id, 'send_messages'\)/i);
  assert.match(realtimeBroadcastMigration, /private\.is_community_enabled\(\)/i);
  assert.match(realtimeBroadcastMigration, /private\.can_view_private_community_channel\(channel\.space_id\)/i);
});

testCase("access revocation events are private and PreICFES access is checked server-side", () => {
  assert.match(accessRevocationMigration, /create table if not exists public\.community_access_status_events/i);
  assert.match(accessRevocationMigration, /create table if not exists public\.community_space_access_events/i);
  assert.match(accessRevocationMigration, /create policy community_access_status_events_read_own[\s\S]*?using \(user_id = \(select auth\.uid\(\)\)\)/i);
  assert.match(accessRevocationMigration, /create policy community_space_access_events_read_own[\s\S]*?using \(user_id = \(select auth\.uid\(\)\)\)/i);
  assert.match(accessRevocationMigration, /create or replace function public\.get_my_community_space_access_status\(p_space_id uuid\)/i);
  assert.match(accessRevocationMigration, /grant execute on function public\.get_my_community_space_access_status\(uuid\) to authenticated/i);
});

testCase("private global presence and membership-role changes are scoped and revoke stale subscriptions", () => {
  assert.match(presenceRevocationMigration, /realtime\.topic\(\) = 'community-presence'/i);
  assert.match(presenceRevocationMigration, /private\.has_space_permission\([\s\S]*?'view_channels'/i);
  assert.match(presenceRevocationMigration, /after insert or update or delete on public\.community_space_members/i);
  assert.match(presenceRevocationMigration, /after insert or update or delete on public\.community_space_member_roles/i);
  assert.match(communityPage, /event\.change_type === "membership" \|\| event\.change_type === "role"/);
  assert.match(communityPage, /window\.location\.replace\("\/comunidad"\)/);
});

testCase("global kicks and bans terminate the active meeting even from a PreICFES space", () => {
  assert.match(communityPage, /const isGlobalBan = status\.blocked === true[\s\S]*?status\.restriction_type === "ban"[\s\S]*?status\.restriction_type === "kick"/);
  assert.doesNotMatch(communityPage, /const isGlobalBan = activeSpace\?\.space_type === "global"/);
  assert.match(communityPage, /setMeetingJoinCompleted\(false\)[\s\S]*?stopCommunityTyping\(\)/);
});


testCase("global community bans block every space while scoped PreICFES kicks remain separate", () => {
  assert.match(globalSpaceRestrictionMigration, /create or replace function private\.can_access_community_space\(p_space_id uuid\)/i);
  assert.match(globalSpaceRestrictionMigration, /and not private\.is_community_kicked\(\)\s+and exists/i);
  assert.doesNotMatch(globalSpaceRestrictionMigration, /space\.space_type <> 'global'/i);
  assert.match(globalSpaceRestrictionMigration, /restriction\.space_id = p_space_id[\s\S]*?restriction\.restriction_type = 'kick'/i);
});


testCase("anonymous and authenticated clients cannot truncate or add DDL metadata to public tables", () => {
  assert.match(
    revokeExcessClientTablePrivilegesMigration,
    /revoke\s+truncate,\s*references,\s*trigger,\s*maintain\s+on all tables in schema public\s+from anon, authenticated/i,
  );
  assert.match(
    revokeExcessClientTablePrivilegesMigration,
    /alter default privileges for role postgres in schema public\s+revoke\s+truncate,\s*references,\s*trigger,\s*maintain\s+on tables\s+from anon, authenticated/i,
  );
  assert.doesNotMatch(
    revokeExcessClientTablePrivilegesMigration,
    /revoke\s+(all|select|insert|update|delete)\b/i,
  );
});


testCase("global Community role changes emit self-only access refresh events", () => {
  assert.match(globalRoleAccessEventsMigration, /alter table public\.community_access_status_events[\s\S]*?add column if not exists change_type text/i);
  assert.match(globalRoleAccessEventsMigration, /values \(old\.user_id, 'role'\)/i);
  assert.match(globalRoleAccessEventsMigration, /values \(new\.user_id, 'role'\)/i);
  assert.match(globalRoleAccessEventsMigration, /create trigger community_global_role_access_event[\s\S]*?after insert or update or delete on public\.community_member_roles/i);
  assert.match(globalRoleAccessEventsMigration, /revoke all on function private\.publish_community_global_role_access_event\(\)[\s\S]*?from public, anon, authenticated/i);
});

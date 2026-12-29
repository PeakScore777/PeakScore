import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [
  tokenRoute,
  meetingRoom,
  meetingSounds,
  meetingMediaSettingsModal,
  communityPage,
  rootLayout,
  globalNavbar,
  channelApi,
  founderStudio,
  profileStudio,
  memberProfileStyles,
  communityEditorStyles,
  nameStyleEditorStyles,
  channelTypesMigration,
  settingsMigration,
  meetingsStyles,
  nextConfig,
  communityThemeStyles,
  packageJson,
  meetingChatApi,
  participantMediaApi,
  meetingSessionsMigration,
  meetingSendPermissionMigration,
  meetingModerationMigration,
  rafaelTimeoutOwnerMigration,
  keruvGemini,
  rafaelGemini,
  meetingModerationParityMigration,
  meetingPermissionAndRateMigration,
  meetingChatAtomicMigration,
  meetingAllRoomsSocialMigration,
  communitySpaceLoader,
  meetingJoinPrefetch,
  communityChatLiveStyles,
  communityStyles
] = await Promise.all([
  readFile(new URL("../app/api/community/meetings/token/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityMeetingRoom.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/meeting-sounds.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/MeetingMediaSettingsModal.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/layout.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/layout/GlobalNavbar.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/channels/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityFounderStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-editor.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202134507_community_meetings_channel_types.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202134513_community_meetings_channel_settings.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-meetings.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../next.config.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../package.json", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")).then((value) => JSON.parse(value)),
  readFile(new URL("../app/api/community/meetings/chat/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/meetings/participant-media/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202221607_community_meeting_private_chat_sessions.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202223605_community_meeting_chat_send_permission.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202222718_meeting_chat_rafael_strike_feedback.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261202222723_rafael_meeting_automatic_timeout_owner.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/keruv-gemini.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/rafael-gemini.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203000934_meeting_chat_channel_moderation_parity.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203001308_meeting_chat_permission_and_rate_guards.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203202512_meeting_chat_atomic_insert.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261203001452_meeting_chat_all_rooms_social_guard.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunitySpaceJourneyLoader.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/community/meeting-join-prefetch.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);


const communityChatLiveCss = await readFile(new URL("../app/comunidad/community-chat-live.css", import.meta.url), "utf8");

testCase("participant gallery uses an explicit 2x2 mosaic for groups of two to four", () => {
  const layoutStart = meetingRoom.indexOf("// Explicit participant layouts keep the stage predictable");
  assert.ok(layoutStart >= 0);
  const layout = meetingRoom.slice(layoutStart, layoutStart + 900);
  assert.match(layout, /visibleCount <= 4/);
  assert.match(layout, /return "is-small-group"/);
  assert.match(meetingsStyles, /participant-grid\.is-small-group\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(meetingsStyles, /participant-grid\.is-small-group\s*\{[^}]*grid-template-rows:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
});


testCase("mobile member swipe moves only the full-screen drawer and keeps chat visible underneath", () => {
  const gestureStart = communityPage.indexOf("Reveal members from the right");
  const gestureEnd = communityPage.indexOf("function clearMobileChannelDrag", gestureStart);
  assert.ok(gestureStart >= 0 && gestureEnd > gestureStart);
  const gesture = communityPage.slice(gestureStart, gestureEnd);
  assert.match(gesture, /width \+ deltaX/);
  const memberTrackStart = gesture.indexOf("activeMemberGesture?.dragging && activeLayers.memberSidebar");
  assert.ok(memberTrackStart >= 0);
  const memberTrack = gesture.slice(memberTrackStart, gesture.indexOf("\n        }", memberTrackStart));
  assert.match(memberTrack, /activeLayers\.memberSidebar\.style\.setProperty\([\s\S]*?translate3d\(\$\{activeMemberGesture\.nextX\}px, 0, 0\)/);
  assert.doesNotMatch(memberTrack, /activeLayers\.chatColumn\.style\.setProperty/);
  assert.match(communityStyles, /community-mobile-navigating \.community-member-sidebar\s*\{\s*transition:\s*none !important;/);
  assert.match(communityStyles, /var\(--community-mobile-member-track-y, 0px\)/);
});

testCase("mobile channel banner does not trigger a React render during swipe start", () => {
  assert.doesNotMatch(communityPage, /mobileChannelsGestureActive|setMobileChannelsGestureActive/);
  assert.match(communityPage, /community-mobile-channel-arming/);
  assert.match(communityPage, /&& \(!isMobileCommunityViewport \|\| mobileChannelsOpen\) &&/);
});

testCase("phone navigation keeps the chat fixed and uses right-side members overlay", () => {
  const unifiedNavigation = communityThemeStyles.slice(communityThemeStyles.lastIndexOf("Unified overlay navigation for phones and portrait tablets"));
  const chatRuleStart = unifiedNavigation.indexOf(".root :global(.community-layout .community-chat-column) {");
  const chatRuleEnd = unifiedNavigation.indexOf("\n  }", chatRuleStart);
  const chatRule = unifiedNavigation.slice(chatRuleStart, chatRuleEnd);
  assert.ok(chatRule.includes("left: 0 !important;"));
  assert.ok(chatRule.includes("transform: translate3d(0, 0, 0) !important;"));
  const memberRuleStart = unifiedNavigation.indexOf(".root :global(.community-layout > .community-member-sidebar),");
  const memberRuleEnd = unifiedNavigation.indexOf("\n  }", memberRuleStart);
  const memberRule = unifiedNavigation.slice(memberRuleStart, memberRuleEnd);
  assert.ok(memberRule.includes("transform: translate3d(100%, 0, 0) !important;"));
  assert.ok(unifiedNavigation.includes("community-mobile-members-open > .community-member-sidebar"));
  assert.ok(unifiedNavigation.includes("community-mobile-channels-open > .community-member-sidebar"));
  assert.ok(unifiedNavigation.includes("community-mobile-channel-gesture > .community-member-sidebar"));
});

testCase("each mobile swipe clears stale drawer transforms before direct manipulation", () => {
  const captureStart = communityPage.indexOf("mobileSwipeLayersRef.current = {", communityPage.indexOf("function handleCommunityTouchStart"));
  const captureEnd = communityPage.indexOf("layout.classList.add(\"community-mobile-gesture-arming\")", captureStart);
  const capture = communityPage.slice(captureStart, captureEnd);
  assert.ok(capture.includes('channelSidebar?.style.removeProperty("transform")'));
  assert.ok(capture.includes('memberSidebar?.style.removeProperty("transform")'));
  assert.ok(capture.includes('memberSidebar?.style.removeProperty("--community-mobile-member-track-y")'));
});

testCase("channel gestures hide the members sheet until the channel drawer completes", () => {
  assert.ok(communityPage.includes('if (channelGesture) layout.classList.add("community-mobile-channel-gesture");'));
  assert.ok(communityPage.includes('layout?.classList.remove("community-mobile-navigating", "community-mobile-gesture-arming", "community-mobile-channel-arming", "community-mobile-member-arming", "community-mobile-channel-gesture", "community-mobile-member-gesture");'));
  assert.ok(communityPage.includes('layout.classList.remove("community-mobile-channel-gesture");'));
});

testCase("portrait channel drawer overlays without shifting the live chat during a swipe", () => {
  const gestureStart = communityPage.indexOf("Reveal members from the right");
  const channelFormula = communityPage.slice(
    communityPage.indexOf("if (channelGesture) {", gestureStart),
    communityPage.indexOf("} else {", communityPage.indexOf("if (channelGesture) {", gestureStart)),
  );
  assert.match(channelFormula, /channelGesture\.drawerWidth/);
  const channelTrackStart = communityPage.indexOf("if (activeChannelGesture?.dragging");
  const channelTrackEnd = communityPage.indexOf("} else if (activeMemberGesture?.dragging", channelTrackStart);
  const channelTrack = communityPage.slice(channelTrackStart, channelTrackEnd);
  assert.match(channelTrack, /activeLayers\.channelSidebar\.style\.setProperty\([\s\S]*?translate3d\(\$\{activeChannelGesture\.nextX\}px, 0, 0\)/);
  assert.doesNotMatch(channelTrack, /activeLayers\.chatColumn\.style\.setProperty/);
  assert.doesNotMatch(channelTrack, /activeLayers\.serverRail\.style\.setProperty/);
  assert.match(communityStyles, /@media \(max-width: 1180px\) and \(orientation: portrait\)/);
  assert.match(communityStyles, /community-sidebar\.community-sidebar-open[\s\S]*?translate3d\(0, 0, 0\)/);
});

testCase("visited channel history is restored from a bounded in-memory cache", () => {
  assert.match(communityPage, /messageHistoryCacheRef = useRef\(new Map<string, Message\[\]>\(\)\)/);
  assert.match(communityPage, /const cachedTimeline = messageHistoryCacheRef\.current\.get\(channel\.id\) \?\? \[\]/);
  assert.match(communityPage, /while \(cache\.size > 8\)/);
  assert.match(communityPage, /messageHistoryLoading \?/);
});

testCase("member details sheet fills the mobile viewport and scrolls only its roster", () => {
  assert.match(communityStyles, /@media \(max-width: 900px\)[\s\S]*?community-member-sidebar\.community-member-sidebar-open[\s\S]*?translateX\(0\)/);
  assert.match(communityStyles, /community-member-sidebar-scroll[\s\S]*?overflow-y:\s*auto/);
  assert.match(communityPage, /community-member-mobile-view/);
});




testCase("meeting tokens require a real user and an RLS-visible active voice or stage channel", () => {
  assert.match(tokenRoute, /supabase\.auth\.getUser\(\)/);
  assert.match(tokenRoute, /from\("community_channels"\)/);
  assert.match(tokenRoute, /\.eq\("is_archived", false\)/);
  assert.match(tokenRoute, /\.in\("channel_type", \["voice", "stage"\]\)/);
  assert.match(tokenRoute, /if \(channelError \|\| !channel\)/);
  assert.match(tokenRoute, /Cache-Control": "no-store"/);
  assert.match(tokenRoute, /export async function POST\(request: Request\)[\s\S]*?catch \(error\)[\s\S]*?MEETING_SERVICE_UNAVAILABLE/);
  assert.doesNotMatch(tokenRoute, /error\.message|authError\.message|channelError\.message/);
  const publicFailureCalls = [...tokenRoute.matchAll(/return fail\(([\s\S]*?)\);/g)]
    .map(([, call]) => call)
    .join("\n");
  assert.doesNotMatch(publicFailureCalls, /LIVEKIT_|PEAKSCORE_|SUPABASE|\.env|migraci[oó]n/i);
  assert.match(tokenRoute, /token: await accessToken\.toJwt\(\)/);
  const tokenSuccessResponse = tokenRoute.match(/return NextResponse\.json\(\{\s*success: true,[\s\S]*?\}, \{/);
  assert.ok(tokenSuccessResponse, "meeting token success response must be explicit");
  assert.doesNotMatch(tokenSuccessResponse[0], /roomName,|channel: \{|capacity: \{/);
});

testCase("meeting access checks stay server-side and never disclose provider configuration", () => {
  assert.match(tokenRoute, /PEAKSCORE_MEETINGS_ENABLED !== "true"/);
  assert.match(tokenRoute, /PEAKSCORE_LIVEKIT_FREE_TIER_CONFIRMED !== "true"/);
  assert.match(tokenRoute, /process\.env\.LIVEKIT_URL/);
  assert.match(tokenRoute, /process\.env\.LIVEKIT_API_KEY/);
  assert.match(tokenRoute, /process\.env\.LIVEKIT_API_SECRET/);
  assert.match(tokenRoute, /MEETING_SERVICE_UNAVAILABLE/);
  assert.match(tokenRoute, /MEETINGS_UNAVAILABLE/);
  const publicFailureCalls = [...tokenRoute.matchAll(/return fail\(([\s\S]*?)\);/g)]
    .map(([, call]) => call)
    .join("\n");
  assert.doesNotMatch(publicFailureCalls, /LIVEKIT_|PEAKSCORE_|SUPABASE|\.env|migraci[oó]n/i);
  assert.doesNotMatch(tokenRoute, /NEXT_PUBLIC_LIVEKIT/);
  assert.match(tokenRoute, /ttl: "15m"/);
  const offlinePriorityStart = meetingRoom.indexOf("const browserIsOffline = typeof navigator !== \"undefined\" && navigator.onLine === false");
  const payloadErrorFallback = meetingRoom.indexOf(": payload?.error ||", offlinePriorityStart);
  assert.ok(offlinePriorityStart >= 0 && payloadErrorFallback > offlinePriorityStart, "offline detection must take priority over stale authentication errors");
  assert.match(meetingRoom, /"No hay conexión a Internet\. Comprueba tu conexión e inténtalo de nuevo\."/);
  assert.match(meetingRoom, /<p>\{error\}<\/p>/);
});


testCase("meeting token preparation overlaps auth/body parsing and independent room/session reads", () => {
  assert.match(tokenRoute, /const \[authResult, body\] = await Promise\.all\(\[/);
  const parallelReadStart = tokenRoute.indexOf("const [\n      { data: roleRows, error: roleRowsError }");
  const parallelReadEnd = tokenRoute.indexOf("] = await Promise.all([", parallelReadStart);
  assert.ok(parallelReadStart >= 0 && parallelReadEnd > parallelReadStart);
  const parallelReadBlock = tokenRoute.slice(parallelReadStart, tokenRoute.indexOf("]);", parallelReadEnd));
  assert.match(parallelReadBlock, /liveKit\.room\.listRooms\(\)/);
  assert.match(parallelReadBlock, /from\("community_meeting_sessions"\)/);
  assert.match(meetingRoom, /void activeRoom\.prepareConnection\(payload\.url, payload\.token\)/);
  assert.doesNotMatch(meetingRoom, /await activeRoom\.prepareConnection/);
  assert.match(meetingRoom, /setLogLevel\("silent"\)/);
  assert.doesNotMatch(meetingRoom, /console\.(log|info|debug|warn|error)\(/);
  assert.doesNotMatch(meetingRoom, /clickToConnectedMs|prepareConnectionMs|liveKitConnectMs/);
});

testCase("MIGUEL missing status RPCs are reported only once per client session", () => {
  assert.match(communityPage, /const miguelMissingStatusRpcWarnings = new Set<string>\(\)/);
  assert.match(communityPage, /if \(miguelMissingStatusRpcWarnings\.has\(rpcName\)\) return/);
  assert.match(communityPage, /reportMiguelStatusRpcError\("get_my_miguel_global_hold", error\)/);
  assert.match(communityPage, /reportMiguelStatusRpcError\("get_my_miguel_raid_hold", error\)/);
  assert.match(communityPage, /Apply the pending MIGUEL migrations/);
});

testCase("screen sharing and stage publishing are server-signed role permissions", () => {
  assert.match(tokenRoute, /supabaseAdmin\.from\("community_voice_channel_settings"\)/);
  assert.match(tokenRoute, /from\("community_space_member_roles"\)/);
  assert.match(tokenRoute, /\.eq\("space_id", channel\.space_id\)/);
  assert.match(tokenRoute, /Space-specific staff assignments count only inside the channel's own space/);
  assert.match(tokenRoute, /screen_share_roles/);
  assert.match(tokenRoute, /stage_speaker_roles/);
  assert.match(tokenRoute, /const canShareScreen = settings\.screen_share_roles\.some/);
  assert.match(tokenRoute, /const canSpeak = !isStage \|\| settings\.stage_speaker_roles\.some/);
  assert.match(tokenRoute, /canPublishSources: allowedSources/);
  assert.match(tokenRoute, /canPublishData: canUseSoundboard/);
  assert.match(tokenRoute, /GLOBAL_SOFT_PARTICIPANT_CAP = 90/);
  assert.match(tokenRoute, /maxParticipants: settings\.max_participants/);
});

testCase("member screen sharing is enabled by default only for voice channels, not stages", () => {
  assert.match(tokenRoute, /DEFAULT_SCREEN_SHARE_ROLES = \["fundador", "administrador", "moderador", "profesor"\]/);
  assert.match(tokenRoute, /DEFAULT_VOICE_SCREEN_SHARE_ROLES = \["fundador", "administrador", "moderador", "profesor", "docente", "estudiante", "miembro", "colaborador", "colaborador_preicfes"\]/);
  assert.match(tokenRoute, /channel\.channel_type === "voice" \? DEFAULT_VOICE_SCREEN_SHARE_ROLES : DEFAULT_SCREEN_SHARE_ROLES/);
  assert.match(tokenRoute, /DEFAULT_STAGE_SPEAKER_ROLES = \["fundador", "administrador", "moderador", "profesor", "docente"\]/);
  assert.match(tokenRoute, /import \{ AccessToken, LiveKitAPI, TrackSource, type VideoGrant \} from "livekit-server-sdk"/);
  assert.match(tokenRoute, /if \(canSpeak\) allowedSources\.push\(TrackSource\.MICROPHONE\)/);
  assert.match(tokenRoute, /if \(canUseCamera\) allowedSources\.push\(TrackSource\.CAMERA\)/);
  assert.match(tokenRoute, /if \(canShareScreen\) allowedSources\.push\(TrackSource\.SCREEN_SHARE, TrackSource\.SCREEN_SHARE_AUDIO\)/);
});

testCase("client starts with camera and microphone disabled and checks grants before enabling them", () => {
  assert.match(meetingRoom, /RoomEvent\.TrackSubscribed/);
  assert.match(meetingRoom, /adaptiveStream: true/);
  assert.match(meetingRoom, /dynacast: true/);
  assert.match(meetingRoom, /if \(!room \|\| !permissions\?\.canSpeak/);
  assert.match(meetingRoom, /if \(!room \|\| !permissions\?\.canUseCamera/);
  assert.match(meetingRoom, /if \(!room \|\| !participant \|\| !permissions\?\.canShareScreen/);
  assert.match(meetingRoom, /createLocalScreenTracks\(\{/);
  assert.match(meetingRoom, /await updateScreenShareReservation\("claim"\)/);
  assert.match(meetingRoom, /participant\.publishTrack\(screenVideoTrack, \{ source: Track\.Source\.ScreenShare \}\)/);
  assert.match(meetingRoom, /participant\.setScreenShareEnabled\(false\)/);
  assert.match(meetingRoom, /await releaseScreenShareReservation\(\)/);
  assert.match(meetingRoom, /ScreenSharePresets\.h720fps15\.resolution/);
  assert.match(meetingRoom, /async function disconnect|const disconnect = useCallback/);
  assert.match(meetingRoom, /disconnectRoomSafely/);
  assert.match(meetingRoom, /disconnectingRoomsRef\.current\.has\(targetRoom\)/);
  assert.doesNotMatch(meetingRoom, /Configuración de audio…/);
  assert.doesNotMatch(meetingRoom, /Configuración de vídeo…/);
  assert.doesNotMatch(meetingRoom, /ps-meetings-device-settings-link/);
  assert.doesNotMatch(meetingRoom, /import MeetingMediaSettingsModal/);
  assert.doesNotMatch(meetingRoom, /mediaSettingsOpen/);
  assert.match(meetingRoom, /isScreenShareStarting/);
  assert.match(meetingRoom, /isCameraStarting/);
  assert.match(meetingRoom, /setIsCameraStarting\(true\)/);
  assert.match(meetingRoom, /setIsCameraStarting\(false\)/);
  assert.match(meetingRoom, /showFrameLoader={cameraTrack\.isLocal && isCameraStarting}/);
  assert.match(meetingRoom, /isCameraStarting \? <ScreenShareFrameLoader label="Iniciando cámara…"/);
  assert.doesNotMatch(meetingRoom, /screenShare\.isLocal \? \([\s\S]*?ps-meetings-local-share-status/);
  assert.match(meetingRoom, /<VideoSurface[\s\S]*?track=\{screenShare\.track\}[\s\S]*?muted=\{screenShare\.isLocal\}/);
  assert.doesNotMatch(meetingRoom, /clickToPublishMs|clickToFirstFrameMs|clickToStopMs/);
  assert.doesNotMatch(meetingRoom, /console\.(log|info|debug|warn|error)\(/);
  assert.match(meetingRoom, /handleCameraFirstFrame/);
  assert.match(meetingSounds, /const SOUND_SOURCES: Record<MeetingEventSoundId, string>/);
  assert.match(meetingSounds, /meeting-join\.mp3/);
  assert.match(meetingSounds, /meeting-leave\.mp3/);
  assert.match(meetingSounds, /meeting-mic-on\.mp3/);
  assert.match(meetingSounds, /meeting-mic-off\.mp3/);
  assert.match(meetingSounds, /meeting-camera-off\.mp3/);
  assert.match(meetingRoom, /playMeetingEventSound\("member-join"\)/);
  assert.match(meetingRoom, /playMeetingEventSound\("member-leave"\)/);
  assert.match(meetingRoom, /"microphone-on"/);
  assert.match(meetingRoom, /"microphone-off"/);
  assert.match(meetingRoom, /"camera-on"/);
  assert.match(meetingRoom, /"camera-off"/);
  assert.match(meetingRoom, /participantSoundsReadyRef/);
  assert.match(meetingRoom, /knownParticipantIdentitiesRef/);
  assert.match(meetingRoom, /screenShareFirstFrameTimeoutRef/);
  assert.match(meetingRoom, /ps-meetings-screen-boot/);
  assert.match(meetingRoom, /function ScreenShareFrameLoader/);
  assert.match(meetingRoom, /showFrameLoader/);
  assert.match(meetingRoom, /setHasVideoFrame\(true\)/);
  assert.match(meetingRoom, /publication\.source === Track\.Source\.ScreenShare/);
  assert.match(meetingRoom, /ps-meetings-screen-boot-profile-head/);
  assert.match(meetingRoom, /ps-meetings-screen-boot-profile-shoulders/);
  assert.doesNotMatch(meetingRoom, /ps-meetings-screen-boot-progress/);
  assert.doesNotMatch(meetingsStyles, /ps-meetings-screen-boot-progress/);
  assert.match(meetingsStyles, /\.ps-meetings-screen-boot-mark[\s\S]*?border-radius:50%/);
});

testCase("voice and stage channels share one stable LiveKit room while the channel body changes", () => {
  assert.match(communityPage, /import\("@\/components\/community\/CommunityMeetingRoom"\)/);
  assert.match(communityPage, /const isMeetingChannel = activeChannel\?\.channel_type === "voice" \|\| activeChannel\?\.channel_type === "stage"/);
  assert.match(communityPage, /\{isMeetingChannel \? \(/);
  assert.match(communityPage, /className="community-channel-body"/);
  assert.match(communityPage, /\{meetingJoinRequested && joinedMeetingChannel && \(/);
  assert.match(communityPage, /<CommunityMeetingRoom[\s\S]*?key=\{joinedMeetingChannel\.id\}/);
  assert.match(communityPage, /channelType=\{joinedMeetingChannel\.channel_type === "stage" \? "stage" : "voice"\}/);
  assert.match(communityPage, /isBackgrounded=\{isMeetingDocked\}/);
  assert.match(communityPage, /isChannelView=\{isMeetingChannel\}/);
  assert.match(communityPage, /\{memberListOpen && !loading && \(!isMeetingChannel \|\| isMobileCommunityViewport\) &&/);
  assert.match(communityPage, /\{!isMeetingChannel && <div className="community-chat-header-actions">/);
});

testCase("founder studio and channel API can create voice and stage channels", () => {
  assert.match(channelApi, /"voice", "stage"/);
  assert.match(founderStudio, /channel_type: "text" \| "announcement" \| "voice" \| "stage"/);
  assert.match(founderStudio, /<option value="voice">Voz<\/option>/);
  assert.match(founderStudio, /<option value="stage">Escenario<\/option>/);
  assert.match(founderStudio, /channel\.channel_type === "voice"/);
  assert.match(founderStudio, /channel\.channel_type === "stage"/);
});

testCase("voice channel migrations preserve founder-only administration and keep settings server-only", () => {
  assert.match(channelTypesMigration, /channel_type in \('text','announcement','voice','stage'\)/);
  assert.match(channelTypesMigration, /manage_community_channel/);
  assert.match(channelTypesMigration, /manage_community_space_channel/);
  assert.match(channelTypesMigration, /'sala-general'.*'Sala general'/s);
  assert.match(channelTypesMigration, /'escenario-eventos'.*'Escenario de eventos'/s);
  assert.match(settingsMigration, /alter table public\.community_voice_channel_settings enable row level security/);
  assert.match(settingsMigration, /revoke all on public\.community_voice_channel_settings from public, anon, authenticated/);
  assert.match(settingsMigration, /grant select, insert, update, delete on public\.community_voice_channel_settings to service_role/);
  assert.match(settingsMigration, /screen_share_roles text\[\] not null default/);
  assert.match(settingsMigration, /stage_speaker_roles text\[\] not null default/);
});

testCase("meeting layout keeps LiveKit tiles in the room and renders the separate voice roster in community navigation", () => {
  assert.match(meetingsStyles, /\.ps-meetings-content/);
  assert.match(meetingsStyles, /\.ps-meetings-screen-share/);
  assert.doesNotMatch(meetingRoom, /sidebarMount|ps-meetings-sidebar-presence|ps-meetings-sidebar-participant/);
  assert.match(communityPage, /community-voice-channel-roster/);
  assert.match(meetingRoom, /ps-meetings-participants/);
  assert.match(meetingsStyles, /@media \(max-width:760px\)/);
  assert.match(meetingsStyles, /\.ps-meetings-hide-community-roster/);
});


testCase("leaving the community during connection cancels the pending attempt and releases the LiveKit room", () => {
  assert.match(meetingRoom, /const mountedRef = useRef\(true\)/);
  assert.match(meetingRoom, /const connectAttemptRef = useRef\(0\)/);
  assert.match(meetingRoom, /const connectionInFlightRef = useRef\(false\)/);
  assert.match(meetingRoom, /connectAttemptRef\.current \+= 1/);
  assert.match(meetingRoom, /if \(!isCurrentAttempt\(\) \|\| roomRef\.current !== activeRoom\) \{\s*await disconnectRoomSafely\(activeRoom\)/);
  assert.match(meetingRoom, /if \(connectingRoom\) \{[\s\S]*?await disconnectRoomSafely\(connectingRoom\)/);
  assert.match(meetingRoom, /if \(connectAttemptRef\.current === attemptId\) \{\s*connectionInFlightRef\.current = false/);
});


testCase("switching voice or stage channels leaves the previous LiveKit room", () => {
  assert.match(meetingRoom, /const previousChannelIdRef = useRef\(channelId\)/);
  assert.match(meetingRoom, /if \(previousChannelIdRef\.current === channelId\) return;\s*previousChannelIdRef\.current = channelId;\s*void disconnect\(\);/);
  assert.match(meetingRoom, /\}, \[channelId, disconnect\]\)/);
});


testCase("meeting room uses an in-call participant panel while channel navigation owns the compact voice roster", () => {
  assert.match(meetingRoom, /ps-meetings-participant-grid/);
  assert.match(meetingRoom, /ps-meetings-participant-placeholder/);
  assert.doesNotMatch(meetingRoom, /sidebarMount|community-channel-row > \.community-nav-active/);
  assert.match(meetingRoom, /const mountDeviceMenu = \(content: ReactNode\): ReactNode =>/);
  assert.match(communityPage, /community-voice-channel-roster/);
  assert.match(meetingRoom, /className=\{"ps-meetings-participants"/);
  assert.match(meetingRoom, /aria-label="Más opciones de reunión"/);
  assert.match(meetingRoom, /aria-label="Salir de la reunión"/);
  assert.match(meetingRoom, /toggleFullscreen/);
  assert.match(meetingRoom, /Pantalla completa/);
  assert.match(meetingsStyles, /\.ps-meetings-control-group/);
  assert.match(meetingsStyles, /\.ps-meetings-more-menu/);
  assert.match(meetingsStyles, /grid-template-columns:minmax\(0,1fr\);/);
  assert.doesNotMatch(meetingsStyles, /ps-meetings-sidebar-presence|ps-meetings-sidebar-participant/);
  assert.match(meetingsStyles, /\.ps-meetings-room:fullscreen/);
});

testCase("meeting participants remain visible as avatar tiles when cameras are off", () => {
  assert.match(meetingRoom, /participants\.map\(\(participant\) => \{/);
  assert.match(meetingRoom, /cameraTrackByParticipant\.get\(participant\.identity\)/);
  assert.match(meetingRoom, /<ParticipantAvatar\s+name=\{participant\.isLocal \? ownDisplayName : \(participant\.name \|\| participant\.identity\)\}\s+speaking=\{participant\.isSpeaking\}\s+avatarUrl=\{participant\.isLocal \? \(ownAvatarUrl \|\| participantAvatarUrl\(participant\)\) : participantAvatarUrl\(participant\)\}/);
});


testCase("LiveKit Cloud regional signalling and HTTPS region lookup are allowed by CSP", () => {
  assert.match(nextConfig, /wss:\/\/\*\.livekit\.cloud/);
  assert.match(nextConfig, /https:\/\/\*\.livekit\.cloud/);
  assert.match(nextConfig, /url\.hostname\.endsWith\("\.livekit\.cloud"\)/);
  assert.match(nextConfig, /wss:\/\/\$\{url\.host\}/);
  assert.match(nextConfig, /https:\/\/\$\{url\.host\}/);
  assert.match(nextConfig, /"connect-src"/);
  assert.match(nextConfig, /https:\/\/cdn\.jsdelivr\.net/);
  assert.match(nextConfig, /https:\/\/storage\.googleapis\.com/);
  assert.match(nextConfig, /wasm-unsafe-eval/);
});


testCase("voice channel sidebar roster uses global presence and keeps LiveKit rendering inside the room", () => {
  assert.doesNotMatch(meetingRoom, /sidebarMount|ps-meetings-sidebar-presence|ps-meetings-sidebar-participant/);
  assert.match(meetingRoom, /createPortal\(content, document\.body\)/);
  assert.doesNotMatch(meetingsStyles, /ps-meetings-sidebar-presence|ps-meetings-sidebar-participant|ps-meetings-sidebar-avatar/);
  assert.match(communityPage, /voice_joined_at: next\.joinedAt/);
  assert.match(communityPage, /activeSpace\.visibility === "public"/);
  assert.match(communityPage, /!voiceChannel\.is_private/);
  assert.match(communityPage, /participants\.sort\(\(a, b\) => Date\.parse\(a\.joinedAt\) - Date\.parse\(b\.joinedAt\)\)/);
  assert.match(communityPage, /voiceParticipants\.slice\(0, 8\)/);
  assert.match(communityPage, /\+\{overflowCount\} conectados a la llamada/);
  assert.match(meetingRoom, /ps-meetings-participants/);
  assert.match(meetingRoom, /participantsOpen/);
  assert.match(meetingRoom, /Ocultar participantes/);
  assert.match(meetingRoom, /participantMicrophoneEnabled/);
  assert.match(meetingRoom, /cameraIsEnabled \? <Camera size=\{15\}\/\> : <CameraOff size=\{15\}\/\>/);
  assert.match(meetingsStyles, /\.ps-meetings-room \{/);
});


testCase("meeting room reclaims the hidden member sidebar grid track and fills the available desktop width", () => {
  assert.match(communityThemeStyles, /\.community-layout:has\(\.ps-meetings-room\)/);
  assert.match(communityThemeStyles, /grid-template-columns:\s*80px\s+320px\s+minmax\(0,\s*1fr\)/);
  assert.match(communityThemeStyles, /community-layout:has\(\.ps-meetings-room\) \.community-member-sidebar/);
  assert.match(communityThemeStyles, /display:\s*none\s*!important/);
  assert.match(communityThemeStyles, /community-layout:has\(\.ps-meetings-room\) \.community-chat-column/);
  assert.match(communityThemeStyles, /width:\s*100%\s*!important/);
});


testCase("voice participants are visible from the in-call participant panel, not the channel list", () => {
  assert.doesNotMatch(meetingRoom, /ps-meetings-sidebar-participant|ps-meetings-sidebar-avatar|ps-meetings-sidebar-presence/);
  assert.match(meetingRoom, /className=\{\"ps-meetings-participants\"/);
  assert.match(meetingRoom, /participants\.map\(\(participant\) => \{/);
  assert.match(meetingRoom, /onClick=\{\(\) => onOpenMemberProfile\(participant\.identity\)\}/);
  assert.doesNotMatch(meetingRoom, /ps-meetings-account-dock/);
  assert.doesNotMatch(meetingRoom, /onOpenOwnProfile/);
  assert.doesNotMatch(meetingRoom, /Voz conectada/);
  assert.match(meetingsStyles, /\.ps-meetings-account-dock\s*\{\s*display:none!important/);
});
testCase("LiveKit token metadata uses the same community avatar storage path as the member roster", () => {
  assert.match(tokenRoute, /select\("display_name,avatar_path"\)/);
  assert.match(tokenRoute, /community-profile-avatars/);
  assert.match(tokenRoute, /getPublicUrl\(profile\.avatar_path\)/);
  assert.match(tokenRoute, /metadata: JSON\.stringify\(/);
  assert.doesNotMatch(tokenRoute, /NEXT_PUBLIC_LIVEKIT_API_SECRET/);
});


testCase("meeting removes adaptive quality copy and renders an audio-only tile without a dark backing card", () => {
  assert.doesNotMatch(meetingRoom, /Calidad adaptativa/);
  assert.doesNotMatch(meetingRoom, /ps-meetings-control-extra/);
  assert.match(meetingRoom, /is-audio-only/);
  assert.match(meetingsStyles, /\.ps-meetings-camera-tile\.is-audio-only/);
  assert.match(meetingsStyles, /\.ps-meetings-stage \{\s*padding:0;\s*border-color:transparent;\s*background:transparent;/);
  assert.match(meetingsStyles, /background:transparent!important/);
});

testCase("microphone and camera split controls enumerate and switch real LiveKit devices", () => {
  assert.match(meetingRoom, /Room\.getLocalDevices\("audioinput", false\)/);
  assert.match(meetingRoom, /Room\.getLocalDevices\("audiooutput", false\)/);
  assert.match(meetingRoom, /Room\.getLocalDevices\("videoinput", false\)/);
  assert.match(meetingRoom, /room\.switchActiveDevice\(kind, deviceId\)/);
  assert.match(meetingRoom, /Opciones de micrófono y altavoces/);
  assert.match(meetingRoom, /Opciones de cámara/);
  assert.match(meetingRoom, /Volumen de salida/);
  assert.match(meetingRoom, /volume=\{speakerVolume \/ 100\}/);
  assert.match(meetingsStyles, /\.ps-meetings-volume-control/);
  assert.match(meetingsStyles, /\.ps-meetings-device-menu/);
  assert.match(meetingsStyles, /\.ps-meetings-device-chevron/);
});

testCase("PeakScore soundboard broadcasts a short allow-listed sound ID to other room participants", () => {
  assert.match(tokenRoute, /canPublishData: canUseSoundboard/);
  assert.match(meetingRoom, /MEETING_SOUNDBOARD_TOPIC/);
  assert.match(meetingRoom, /playPeakScoreSound\(soundId, 1\)\.then\(\(\) => true\)\.catch\(\(\) => false\)/);
  assert.match(meetingRoom, /playPeakScoreSound\(soundId, 1\)\.catch/);
  assert.match(meetingRoom, /RoomEvent\.DataReceived/);
  assert.match(meetingRoom, /isSoundId\(soundId\)/);
  assert.match(meetingRoom, /room\.localParticipant\.publishData\(/);
  assert.match(meetingRoom, /new TextEncoder\(\)\.encode\(soundId\)/);
  assert.match(meetingRoom, /playPeakScoreSound\(soundId, 1\)/);
  assert.match(meetingsStyles, /\.ps-meetings-sound-menu/);
  assert.match(meetingsStyles, /\.ps-meetings-sound-grid/);
});


testCase("premium meeting effects are granted only to founder, admin, moderator and professor roles", () => {
  assert.match(tokenRoute, /PREMIUM_MEETING_EFFECT_ROLES = \["fundador", "administrador", "moderador", "profesor"\]/);
  assert.match(tokenRoute, /const canUsePremiumMeetingEffects = PREMIUM_MEETING_EFFECT_ROLES\.some\(\(role\) => roleKeys\.has\(role\)\)/);
  assert.match(tokenRoute, /const canUseSoundboard = canUsePremiumMeetingEffects/);
  assert.match(tokenRoute, /const canUseBackgroundEffects = canUsePremiumMeetingEffects/);
  assert.match(tokenRoute, /canPublishData: canUseSoundboard/);
  assert.match(tokenRoute, /canUseSoundboard,/);
  assert.match(tokenRoute, /canUseBackgroundEffects,/);
  assert.match(meetingRoom, /permissions\?\.canUseSoundboard/);
  assert.match(meetingRoom, /permissions\?\.canUseBackgroundEffects/);
});

testCase("camera effects remove only generic samples and keep the custom camera collection", () => {
  assert.equal(packageJson.dependencies["@livekit/track-processors"], "0.9.0");
  assert.match(meetingRoom, /await import\("@livekit\/track-processors"\)/);
  assert.match(meetingRoom, /supportsBackgroundProcessors\(\)/);
  assert.match(meetingRoom, /supportsModernBackgroundProcessors\(\)/);
  assert.match(meetingRoom, /maxFps: 20/);
  assert.match(meetingRoom, /maskBlending: "alpha"/);
  assert.match(meetingRoom, /alphaRange: \[0\.05, 0\.45\]/);
  assert.match(meetingRoom, /temporalSmoothing: false/);
  assert.match(meetingRoom, /await cameraTrack\.setProcessor\(processor\)/);
  assert.match(meetingRoom, /await currentTrack\.stopProcessor\(\)\.catch/);
  assert.match(meetingRoom, /backgroundMode/);
  assert.match(meetingRoom, /backgroundBusy/);
  assert.match(meetingRoom, /id: "none", label: "Original"/);
  assert.match(meetingRoom, /id: "blur", label: "Desenfoque"/);
  assert.match(meetingRoom, /id: "blur-strong", label: "Desenfoque intenso"/);
  for (const scene of ["cabana-alpina", "catedral-gotica", "dark-academia", "galeria-de-arte", "jardin-zen", "jet-privado", "estudio-ejecutivo", "penthouse-nocturno", "villa-frente-al-mar"]) {
    assert.match(meetingRoom, new RegExp(scene));
  }
  assert.doesNotMatch(meetingRoom, /Estudio PeakScore|Aula PeakScore|peakscore-studio\.svg|learning-room\.svg/);
  assert.match(meetingRoom, /\(\["blur", "blur-strong"\] as const\)\.map/);
  assert.match(meetingRoom, /mode: "virtual-background", imagePath/);
  assert.doesNotMatch(meetingRoom, /rooftop-exclusivo|Rooftop exclusivo/);
  assert.match(meetingMediaSettingsModal, /ps-media-background-grid/);
  assert.match(meetingMediaSettingsModal, /canUseBackgroundEffects/);
  assert.match(meetingsStyles, /\.ps-meetings-background-library-preview/);
  assert.match(meetingsStyles, /\.ps-media-background-image/);
});

testCase("meeting controls no longer draw the decorative microphone level bar and retain accessible feedback", () => {
  assert.doesNotMatch(meetingRoom, /ps-meetings-mic-bars/);
  assert.doesNotMatch(meetingsStyles, /ps-meetings-mic-bars|psMeetingsMicBar/);
  assert.match(meetingRoom, /isLocalSpeaking/);
  assert.match(meetingRoom, /data-tooltip=\{screenShareTakenByAnother[\s\S]*?screenShareEnabled \? "Dejar de compartir" : "Compartir pantalla"\}/);
  assert.match(meetingRoom, /disabled=\{busyControl !== null \|\| screenShareTakenByAnother\}/);
  assert.match(meetingsStyles, /\.ps-meetings-control\[data-tooltip\]/);
  assert.match(meetingsStyles, /@keyframes psMeetingsMicNod/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-camera-on/);
  assert.match(meetingsStyles, /@keyframes psMeetingsCameraPulse/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-camera-on::before/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-sharing/);
});


testCase("meeting control dock hides after pointer inactivity and returns on movement or focus", () => {
  assert.match(meetingRoom, /controlsVisible/);
  assert.match(meetingRoom, /MEETING_CONTROLS_IDLE_MS = 2_600/);
  assert.match(meetingRoom, /onPointerMove=\{\(event\) =>/);
  assert.match(meetingRoom, /revealMeetingControls\(\)/);
  assert.match(meetingRoom, /handleControlbarPointerEnter/);
  assert.match(meetingRoom, /handleControlbarPointerLeave/);
  assert.match(meetingRoom, /ps-meetings-controlbar\" \+ \(!controlsVisible \? \" is-hidden\"/);
  assert.match(meetingsStyles, /\.ps-meetings-controlbar\.is-hidden/);
  assert.match(meetingsStyles, /@media \(hover:none\)/);
});

testCase("meeting control hover uses a neutral jelly animation without turning controls green", () => {
  assert.match(meetingsStyles, /@keyframes psMeetingsControlJelly/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-active:hover:not\(:disabled\)/);
  assert.match(meetingsStyles, /background:#3a3f48!important/);
  assert.match(meetingsStyles, /psMeetingsControlJelly \.58s/);
  assert.match(meetingsStyles, /ps-meetings-control\[aria-label\*="Compartir"\]:hover/);
});

testCase("meeting avatars always use the same PeakScore default avatar as the member profile API", () => {
  assert.match(communityPage, /ownCommunityAvatarUrl = ownCommunityMember\?\.avatar_url \|\| profile\?\.avatar_url \|\| DEFAULT_COMMUNITY_AVATAR/);
  assert.match(meetingRoom, /DEFAULT_MEETING_AVATAR = "\/avatars\/default-user\.png"/);
  assert.match(meetingRoom, /return DEFAULT_MEETING_AVATAR/);
  assert.match(meetingRoom, /ownAvatarUrl \|\| participantAvatarUrl\(participant\)/);
  assert.match(tokenRoute, /avatarUrl:[\s\S]*?"\/avatars\/default-user\.png"/);
  assert.match(tokenRoute, /select\("display_name,avatar_path"\)/);
});


testCase("meeting controls float without an outer grey dock and all active states stay neutral grey", () => {
  assert.match(meetingsStyles, /\.ps-meetings-controlbar \{[\s\S]*?border:0!important/);
  assert.match(meetingsStyles, /\.ps-meetings-controlbar \{[\s\S]*?background:transparent!important/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-active,[\s\S]*?background:#343840!important/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-sharing[\s\S]*?background:#343840!important/);
  assert.match(meetingsStyles, /\.ps-meetings-control-count[\s\S]*?background:#777f8b!important/);
  assert.match(meetingsStyles, /\.ps-meetings-control:hover:not\(:disabled\)[\s\S]*?background:#454b55!important/);
});

testCase("participant roster grows with rows and never stretches into unused vertical space", () => {
  assert.match(meetingsStyles, /\.ps-meetings-content \{\s*align-items:start;/);
  assert.match(meetingsStyles, /\.ps-meetings-participants \{\s*align-self:start;\s*height:fit-content;/);
  assert.match(meetingsStyles, /\.ps-meetings-participant-list \{\s*flex:0 1 auto;/);
  assert.match(meetingsStyles, /max-height:390px/);
  assert.match(meetingsStyles, /\.ps-meetings-participant \{\s*min-height:48px/);
});

testCase("meeting controls use improved elastic hover and press animations while respecting reduced motion", () => {
  assert.match(meetingsStyles, /@keyframes psMeetingsControlJelly/);
  assert.match(meetingsStyles, /@keyframes psMeetingsControlPress/);
  assert.match(meetingsStyles, /prefers-reduced-motion:reduce[\s\S]*?ps-meetings-control:active/);
});

testCase("meeting control jelly motion animates only the icon glyph, never the whole button", () => {
  const hoverBlock = meetingsStyles.slice(meetingsStyles.lastIndexOf("/* Final icon-only meeting control override"));
  assert.match(hoverBlock, /\.ps-meetings-control:hover:not\(:disabled\)[\s\S]*?animation:none!important/);
  assert.match(hoverBlock, /\.ps-meetings-control\.is-active:hover:not\(:disabled\) svg[\s\S]*?animation:psMeetingsControlJelly/);
  assert.match(hoverBlock, /\.ps-meetings-control:active:not\(:disabled\) svg[\s\S]*?psMeetingsControlPress/);
});


testCase("selecting a voice channel automatically joins without enabling local media", () => {
  assert.match(meetingRoom, /useEffect\(\(\) => \{\s*if \(!channelId\) return;[\s\S]*?void connect\(\);\s*\}, \[channelId, connect\]\)/);
  assert.doesNotMatch(meetingRoom, /Conectarte a la sala/);
  assert.doesNotMatch(meetingRoom, /Entrar a la reunión/);
  assert.match(meetingRoom, /SpaceMoonErrorAnimation/);
  assert.match(meetingRoom, /Volver a entrar/);
  assert.match(meetingRoom, /onClick=\{leaveMeeting\}/);
  const connectStart = meetingRoom.indexOf("const connect = useCallback");
  const connectEnd = meetingRoom.indexOf("const disconnect = useCallback", connectStart);
  const joinFlow = meetingRoom.slice(connectStart, connectEnd);
  assert.doesNotMatch(joinFlow, /setMicrophoneEnabled\(true\)|setCameraEnabled\(true\)/);
});

testCase("voice room code and join token are prefetched in parallel with explicit room selection", () => {
  assert.match(communityPage, /onPointerEnter=\{\(\) => \{[\s\S]*?loadCommunityMeetingRoom\(\)/);
  assert.match(communityPage, /onFocus=\{\(\) => \{[\s\S]*?loadCommunityMeetingRoom\(\)/);
  assert.match(communityPage, /onPointerDown=\{\(\) => \{[\s\S]*?prefetchMeetingJoinToken\(channel\.id\)/);
  assert.match(communityPage, /prefetchMeetingJoinToken\(selected\.id\)/);
  assert.match(communityPage, /onClick=\{\(\) => void selectChannel\(channel\)\}/);
  assert.match(meetingRoom, /consumeMeetingJoinToken\(channelId\)/);
  assert.match(meetingJoinPrefetch, /pendingJoinTokens/);
  assert.match(meetingJoinPrefetch, /MAX_PREFETCH_AGE_MS/);
  assert.match(meetingRoom, /setLogLevel\("silent"\)/);
  assert.doesNotMatch(meetingRoom, /console\.(log|info|debug|warn|error)\(/);
});

testCase("participants header is text-only without the people icon or dividing border", () => {
  assert.match(meetingRoom, /<header>[\s\S]*?<span>Participantes<\/span><strong>\{participants\.length\}<\/strong>[\s\S]*?closeMobileMeetingSheet\("participants"\)/);
  assert.doesNotMatch(meetingRoom, /<header><Users size=\{15\}\/> Participantes/);
  assert.match(meetingsStyles, /\.ps-meetings-participants > header \{[\s\S]*?border-bottom:0!important/);
});

testCase("one audio-only participant gets a centered stage without a dark participant tile", () => {
  assert.match(meetingsStyles, /\.ps-meetings-participant-grid:has\(\.ps-meetings-camera-tile:only-child\)/);
  assert.match(meetingsStyles, /\.ps-meetings-camera-tile\.is-audio-only:only-child/);
  assert.match(meetingRoom, /participants\.map\(\(participant\) =>/);
});


testCase("meeting gallery switches between single-speaker, small-group and large Zoom layouts", () => {
  assert.match(meetingRoom, /const galleryLayout = useMemo\(\(\) => \{[\s\S]*?visibleCount <= 1[\s\S]*?visibleCount <= 4[\s\S]*?visibleCount <= 9[\s\S]*?is-large-gallery/);
  assert.match(meetingRoom, /const participants = useMemo\([\s\S]*?\[room, roomRevision\]/);
  assert.match(meetingRoom, /const publishedTracks = useMemo/);
  assert.match(meetingRoom, /const ParticipantAvatar = memo/);
  assert.match(meetingRoom, /const VideoSurface = memo/);
  assert.match(meetingRoom, /const AudioSurface = memo/);
  assert.match(meetingRoom, /ps-meetings-participant-grid \" \+ galleryLayout/);
  assert.match(meetingRoom, /data-participant-count=\{isBackgrounded \? galleryParticipants\.length : participants\.length\}/);
  assert.match(meetingRoom, /cameraTrack \? \" has-video\" : \" is-audio-only\"/);
});

testCase("meeting gallery renders each LiveKit participant once and marks the local user", () => {
  assert.match(meetingRoom, /const participants = useMemo\([\s\S]*?room\.localParticipant, \.\.\.Array\.from\(room\.remoteParticipants\.values\(\)\)[\s\S]*?\[room, roomRevision\]/);
  assert.match(meetingRoom, /participant\.isLocal \? ownDisplayName : \(participant\.name \|\| participant\.identity\)/);
  assert.match(meetingRoom, /participant\.isLocal \? \" · Tú\"/);
});

testCase("hybrid meeting keeps a compact Zoom participant panel inside the VC without Discord sidebar presence", () => {
  assert.doesNotMatch(meetingRoom, /ps-meetings-sidebar-presence|ps-meetings-sidebar-participant/);
  assert.match(meetingRoom, /className=\{"ps-meetings-participants" \+ \(mobileSheetExpanded \? " is-expanded" : ""\)/);
  assert.match(meetingsStyles, /\.ps-meetings-content,[\s\S]*?grid-template-columns:minmax\(0,1fr\)!important/);
  assert.match(meetingsStyles, /\.ps-meetings-content > \.ps-meetings-participants \{[\s\S]*?position:absolute!important/);
  assert.match(meetingsStyles, /\.ps-meetings-participants \{[\s\S]*?height:fit-content/);
  assert.match(meetingsStyles, /\.ps-meetings-content:not\(\.has-hidden-participants\) \{\s*align-items:stretch/);
  assert.match(meetingsStyles, /\.ps-meetings-stage \{\s*height:100%;\s*min-height:320px/);
  assert.match(meetingsStyles, /\.ps-meetings-participant-grid\.is-small-group/);
  assert.match(meetingsStyles, /\.ps-meetings-participant-grid\.is-gallery/);
  assert.match(meetingsStyles, /\.ps-meetings-participant-grid\.is-large-gallery/);
});

testCase("screen sharing uses a Zoom-style main canvas and camera filmstrip", () => {
  assert.match(meetingRoom, /!isBackgrounded && \(screenShare \|\| isScreenShareStarting\) \? \([\s\S]*?ps-meetings-screen-share/);
  assert.match(meetingRoom, /participants\.filter\(\(participant\) =>/);
  assert.match(meetingRoom, /ps-meetings-mini-placeholder/);
  assert.match(meetingsStyles, /\.ps-meetings-mini-grid \{[\s\S]*?display:grid/);
  assert.match(meetingsStyles, /\.ps-meetings-screen-share > \.ps-meetings-video-surface/);
});


testCase("opening participants is a floating overlay and never resizes the meeting stage", () => {
  assert.match(meetingsStyles, /\.ps-meetings-content,[\s\S]*?position:relative!important/);
  assert.match(meetingsStyles, /\.ps-meetings-content > \.ps-meetings-stage \{[\s\S]*?grid-column:1/);
  assert.match(meetingsStyles, /\.ps-meetings-content > \.ps-meetings-participants \{[\s\S]*?position:absolute!important/);
  assert.match(meetingsStyles, /\.ps-meetings-content > \.ps-meetings-participants \{[\s\S]*?z-index:35/);
  assert.match(meetingsStyles, /\.ps-meetings-content > \.ps-meetings-participants \{[\s\S]*?right:12px/);
  assert.match(meetingsStyles, /\.ps-meetings-content > \.ps-meetings-participants \{[\s\S]*?width:min\(300px,calc\(100% - 24px\)\)/);
});

testCase("participants panel is a single flat surface without borders, separator lines or header bands", () => {
  assert.match(meetingsStyles, /\.ps-meetings-participants > header,[\s\S]*?background:transparent!important/);
  assert.match(meetingsStyles, /\.ps-meetings-participants > header,[\s\S]*?border:0!important/);
  assert.match(meetingsStyles, /\.ps-meetings-participants \{[\s\S]*?border:0!important/);
  assert.match(meetingsStyles, /\.ps-meetings-participant \{[\s\S]*?border-bottom:0!important/);
  assert.match(meetingsStyles, /\.ps-meetings-participant:hover,[\s\S]*?background:transparent!important/);
  assert.match(meetingsStyles, /background:rgb\(37 40 46 \/ 96%\)!important/);
});


testCase("microphone recovery uses LiveKit failure classification and tries alternate inputs before opening an error", () => {
  assert.match(meetingRoom, /MediaDeviceFailure\.getFailure/);
  assert.match(meetingRoom, /const captureFailure = cause \?\? previousLiveKitError/);
  assert.doesNotMatch(meetingRoom, /console\.(log|info|debug|warn|error)\(/);
  assert.match(meetingRoom, /Chrome ya concede el permiso del micrófono/);
  assert.match(meetingRoom, /Reintentar micrófono/);
  assert.match(meetingRoom, /mediaDeviceFailureMessage\(target, cause, permissionState\)/);
  assert.match(meetingRoom, /MediaDeviceFailure\.DeviceInUse/);
  assert.match(meetingRoom, /Room\.getLocalDevices\("audioinput", false\)/);
  assert.match(meetingRoom, /Room\.getLocalDevices\("videoinput", false\)/);
  assert.match(meetingRoom, /tryAlternateMicrophone/);
  assert.match(meetingRoom, /retryMicrophoneAfterPermissionGrant/);
  assert.match(meetingRoom, /permissionState === "granted"[\s\S]*?retryMicrophoneAfterPermissionGrant/);
  assert.match(meetingRoom, /device-error-primary[\s\S]*?retryMediaPermission\("microphone"\)/);
  assert.match(meetingRoom, /Chrome recibió el permiso, pero no pudo abrir esta entrada de audio/);
  assert.match(meetingRoom, /Permitir que las aplicaciones de escritorio accedan al micrófono/);
  assert.doesNotMatch(meetingRoom, /Chrome ya tiene permiso[^"]*Windows no consiguió iniciar la captura/);
  assert.match(meetingRoom, /switchActiveDevice\("audioinput"/);
  assert.match(meetingRoom, /setMicrophoneEnabled\(true, \{/);
  assert.match(meetingRoom, /PeakScore activó otra entrada/);
  assert.match(meetingRoom, /Windows indica que esta entrada está en uso por otra aplicación/);
  assert.doesNotMatch(meetingRoom, /probeMicrophoneCapture|microphoneCaptureProbeMessage/);
  assert.match(meetingRoom, /No se pudo activar el micrófono/);
  assert.match(meetingRoom, /Cambiar dispositivo/);
  assert.match(meetingRoom, /ps-meetings-device-error-backdrop/);
  assert.match(meetingRoom, /ps-meetings-device-error-dialog/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-backdrop/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-dialog/);
  assert.match(meetingRoom, /role="dialog"/);
  assert.match(meetingRoom, /aria-modal="true"/);
  assert.match(meetingRoom, /permisos del sitio/i);
  assert.match(meetingRoom, /event.key === "Escape"/);
  assert.match(meetingRoom, /Reintentar/);
  assert.match(meetingRoom, /Cambiar dispositivo/);
  assert.match(meetingsStyles, /\.ps-meetings-permission-backdrop/);
  assert.match(meetingsStyles, /\.ps-meetings-permission-dialog/);
});

testCase("AV menus enumerate only the requested device types and reuse a short-lived inventory", () => {
  const refreshStart = meetingRoom.indexOf("const refreshMeetingDevices");
  const menuStart = meetingRoom.indexOf("const openDeviceMenu");
  const menuEnd = meetingRoom.indexOf("const selectMeetingDevice", menuStart);
  const refresh = meetingRoom.slice(refreshStart, menuStart);
  const menu = meetingRoom.slice(menuStart, menuEnd);
  assert.ok(refreshStart >= 0 && menuStart > refreshStart && menuEnd > menuStart);
  assert.match(refresh, /if \(menu === "microphone"\)/);
  assert.match(refresh, /Room\.getLocalDevices\("audioinput", false\)/);
  assert.match(refresh, /Room\.getLocalDevices\("audiooutput", false\)/);
  assert.match(refresh, /Room\.getLocalDevices\("videoinput", false\)/);
  assert.match(menu, /refreshMeetingDevices\(menu\)/);
  assert.match(menu, /inventoryIsFresh/);
  assert.doesNotMatch(menu, /Room\.getLocalDevices/);
  assert.match(meetingRoom, /mediaDevices\.addEventListener\("devicechange"/);
});

testCase("AV dropdown uses titanium accents and a custom scrollbar instead of lime or native styling", () => {
  const titanium = meetingsStyles.slice(meetingsStyles.lastIndexOf("PeakScore titanium AV surface"));
  assert.match(titanium, /scrollbar-width:thin/);
  assert.match(titanium, /scrollbar-color:#858b94/);
  assert.match(titanium, /::-webkit-scrollbar-thumb/);
  assert.match(titanium, /background:linear-gradient\(180deg,#abb1ba 0%,#69717c 100%\)/);
  assert.match(titanium, /#c9cdd3 0 var\(--ps-volume-progress,100%\)/);
  assert.match(titanium, /color:#e2e5e9!important/);
  assert.doesNotMatch(titanium, /#9be37d|#8be66b|#7fe05c|#a6e28d/);
  assert.match(meetingRoom, /--ps-volume-progress/);
});

testCase("media permission help uses PeakScore branding and never sends users to Discord support", () => {
  const permissionDialog = meetingRoom.slice(
    meetingRoom.indexOf("ps-meetings-permission-backdrop"),
    meetingRoom.indexOf("ps-meetings-permission-backdrop") + 4200
  );
  assert.match(permissionDialog, /role="dialog"/);
  assert.match(permissionDialog, /ps-meetings-permission-title/);
  assert.match(permissionDialog, /ps-meetings-permission-description/);
  assert.match(permissionDialog, /Cerrar/);
  assert.doesNotMatch(permissionDialog, /cambia .* a <b>Permitir<\/b>/);
  assert.match(permissionDialog, /\/ayuda\/permisos#microfono/);
  assert.match(permissionDialog, /\/ayuda\/permisos#camara/);
  assert.match(permissionDialog, /Ver guía de solución/);
  assert.doesNotMatch(permissionDialog, /Centro de ayuda de Discord|Soporte técnico de Discord|Supabase/i);
});

testCase("missing or busy media devices show a device-specific message instead of a false permission denial", () => {
  assert.match(meetingRoom, /name === "NotFoundError"/);
  assert.match(meetingRoom, /name === "NotReadableError"/);
  assert.match(meetingRoom, /MediaDeviceFailure\.DeviceInUse/);
  assert.match(meetingRoom, /mediaDeviceFailureMessage\("microphone", captureFailure\)/);
  assert.match(meetingRoom, /mediaDeviceFailureMessage\("camera", cause\)/);
});


testCase("full-screen meeting has its own Discord-style topbar and immersive room canvas", () => {
  assert.match(meetingRoom, /className=\{"ps-meetings-room"[\s\S]*?isFullscreen \? " is-fullscreen"/);
  assert.match(meetingRoom, /ps-meetings-fullscreen-topbar/);
  assert.match(meetingRoom, /EN VIVO/);
  assert.match(meetingRoom, /Salir de pantalla completa/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-fullscreen \{[\s\S]*?width:100vw/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-fullscreen \.ps-meetings-controlbar/);
});
testCase("desktop keeps its joined voice room mounted while mobile leaves when opening a text channel", () => {
  assert.match(meetingRoom, /isBackgrounded\?: boolean/);
  assert.match(meetingRoom, /isChannelView\?: boolean/);
  assert.match(meetingRoom, /leave: leaveMeeting/);
  assert.match(communityPage, /joinedMeetingChannel/);
  assert.match(communityPage, /isMeetingDocked/);
  assert.match(communityPage, /const keepMeetingOnDesktop = !isMobileMeetingViewport[\s\S]*?meetingJoinCompleted/);
  assert.match(communityPage, /const meetingMobileQuery = window\.matchMedia\("\(max-width: 760px\), "/);
  assert.match(communityPage, /if \(meetingJoinRequested && !keepMeetingOnDesktop\)\s*\{\s*meetingMobilePanelActionsRef\.current\?\.leave\(\)/);
  assert.match(communityPage, /if \(!isJoinedVoiceChannel \|\| !meetingJoinRequested\)\s*\{\s*prefetchMeetingJoinToken\(channel\.id\)/);
  assert.match(communityPage, /className="community-channel-body"/);
  assert.match(communityPage, /isBackgrounded=\{isMeetingDocked\}/);
  assert.match(communityPage, /onReturnToCall=\{\(\) => \{ void selectChannel\(joinedMeetingChannel\); \}\}/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-backgrounded\s*\{[\s\S]*?position:fixed!important/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-channel-view:not\(\.is-fullscreen\)/);
  assert.match(communityPage, /community-meeting-network-notice/);
  assert.match(communityPage, /Volver a la sala/);
  assert.match(communityPage, /if \(!isMobileMeetingViewport \|\| !meetingJoinRequested \|\| isMeetingChannel\) return/);
  assert.match(meetingRoom, /isBackgrounded && \(status === "connected" \|\| status === "reconnecting"\)/);
});
testCase("meeting token auth failures distinguish offline service errors from a missing user session", () => {
  assert.match(tokenRoute, /COMMUNITY_NETWORK_UNAVAILABLE/);
  assert.match(tokenRoute, /Comprueba tu conexión a Internet/);
  assert.match(tokenRoute, /AUTH_SESSION_REQUIRED/);
  assert.match(meetingRoom, /joinResult\.status === 0\s*\|\|\s*payload\?\.code === "COMMUNITY_NETWORK_UNAVAILABLE"/);
  assert.match(meetingRoom, /No hay conexión a Internet\. Comprueba tu conexión e inténtalo de nuevo/);
});


testCase("meeting chat is isolated to a unique call session instead of channel text history", () => {
  assert.match(tokenRoute, /community_meeting_sessions/);
  assert.match(tokenRoute, /sessionId: meetingSession\.id/);
  assert.match(tokenRoute, /roomHasParticipants/);
  assert.match(meetingRoom, /meetingSessionId/);
  assert.match(meetingRoom, /table: "community_meeting_messages"/);
  assert.match(meetingRoom, /filter: "session_id=eq\." \+ meetingSessionId/);
  assert.doesNotMatch(meetingRoom, /table: "community_messages"/);
  assert.doesNotMatch(meetingRoom, /from\("community_messages"\)/);
  assert.match(meetingChatApi, /from\("community_meeting_messages"\)/);
  assert.match(meetingChatApi, /moderate_community_meeting_message/);
  assert.match(meetingSessionsMigration, /community_meeting_sessions_one_open_room_idx/);
  assert.match(meetingSessionsMigration, /foreign key \(session_id, channel_id\)/);
  assert.match(meetingSessionsMigration, /alter publication supabase_realtime add table public\.community_meeting_messages/);
});

testCase("meeting chat enforces channel send permission before moderating or storing a message", () => {
  assert.match(meetingChatApi, /can_send_community_meeting_message/);
  assert.match(meetingChatApi, /MEETING_CHAT_SEND_FORBIDDEN/);
  assert.match(meetingSendPermissionMigration, /private\.has_space_permission\(channel\.space_id, 'send_messages'\)/);
  assert.match(meetingSendPermissionMigration, /private\.has_space_permission\(channel\.space_id, 'view_channels'\)/);
  assert.match(meetingSendPermissionMigration, /not channel\.is_read_only/);
  assert.match(meetingSendPermissionMigration, /not channel\.is_archived/);
  assert.match(meetingSendPermissionMigration, /private\.can_view_private_community_channel/);
  assert.match(meetingSendPermissionMigration, /grant execute on function public\.can_send_community_meeting_message\(uuid\)[\s\S]*?to authenticated/);
});

testCase("meeting chat applies Rafael, KÉRUV and Miguel safeguards without exposing bot status to members", () => {
  assert.match(meetingChatApi, /moderateKeruvMessageWithGemini/);
  assert.doesNotMatch(meetingChatApi, /RAFAEL aplicó un silencio temporal|RAFAEL detuvo el mensaje/);
  assert.match(meetingChatApi, /registerRafaelGeminiSignal/);
  assert.match(meetingChatApi, /get_my_community_access_status/);
  assert.match(meetingChatApi, /get_my_miguel_global_hold/);
  assert.match(meetingChatApi, /get_my_miguel_raid_hold/);
  assert.match(meetingChatApi, /spaceId === "00000000-0000-4000-8000-000000000001"/);
  assert.match(meetingSessionsMigration, /private\.keruv_record_blocked_attempt/);
  assert.match(meetingSessionsMigration, /vulgarity[\s\S]*?illegal_activity[\s\S]*?link_sharing[\s\S]*?private_information/);
  assert.match(meetingChatApi, /get_my_miguel_raid_hold/);
  assert.match(meetingSessionsMigration, /register_rafael_meeting_gemini_signal/);
  assert.match(keruvGemini, /meetingSessionId/);
  assert.match(rafaelGemini, /register_rafael_meeting_gemini_signal/);
  assert.doesNotMatch(meetingRoom, /KÉRUV · Protección activa|ps-meetings-chat-guardian|RAFAEL registró una falta|Silencio aplicado por RAFAEL/);
  assert.match(meetingRoom, /disabled=\{!chatDraft\.trim\(\) \|\| !meetingSessionId \|\| chatMuted \|\| chatSending\}/);
  assert.match(meetingRoom, /placeholder="Escriba el mensaje aquí\.\.\."/);
});


testCase("Meeting moderation reuses the shared 30-day Rafael strike ledger and returns only safe counters", () => {
  assert.match(meetingSessionsMigration, /private\.keruv_record_blocked_attempt/);
  assert.match(meetingModerationMigration, /private\.keruv_record_blocked_attempt/);
  assert.match(meetingModerationMigration, /warning_count/);
  assert.match(meetingModerationMigration, /warning_limit', 3/);
  assert.match(meetingModerationMigration, /timeout_applied/);
  assert.match(meetingModerationMigration, /duration_minutes/);
  assert.match(meetingChatApi, /safeModerationFeedback/);
  assert.match(meetingChatApi, /MEETING_MESSAGE_BLOCKED/);
  assert.match(meetingChatApi, /warning_count/);
});

testCase("RAFAEL, not KÉRUV, owns the automatic timeout and its member-visible notice", () => {
  assert.match(rafaelTimeoutOwnerMigration, /automated_by', 'rafael'/);
  assert.ok(rafaelTimeoutOwnerMigration.includes("    'rafael',\n    'automatic_timeout',"));
  assert.match(rafaelTimeoutOwnerMigration, /RAFAEL aplicó el silencio/);
  assert.match(rafaelTimeoutOwnerMigration, /community_member_restrictions/);
  assert.match(rafaelTimeoutOwnerMigration, /restriction_type = 'timeout'/);
  assert.match(rafaelTimeoutOwnerMigration, /warning_count = 3/);
  assert.match(rafaelTimeoutOwnerMigration, /when v_warning_count = 3 then 10/);
  assert.match(rafaelTimeoutOwnerMigration, /when v_warning_count = 4 then 60/);
  assert.match(rafaelTimeoutOwnerMigration, /else 1440/);
});

testCase("Meeting feedback explains hidden moderation with strike progress and a live timeout countdown", () => {
  assert.match(meetingRoom, /ps-meetings-chat-feedback is-/);
  assert.match(meetingRoom, /Incumplimiento de normas detectado/);
  assert.match(meetingRoom, /Silencio temporal aplicado/);
  assert.match(meetingRoom, /Faltas verificadas/);
  assert.match(meetingRoom, /role="progressbar"/);
  assert.match(meetingRoom, /formatMeetingCountdown\(chatRemainingSeconds\)/);
  assert.match(meetingRoom, /setChatMuted\(false\)/);
  assert.match(meetingRoom, /Silencio finalizado/);
  assert.doesNotMatch(meetingRoom, /RAFAEL registró una falta|Silencio aplicado por RAFAEL|RAFAEL y KÉRUV/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-feedback/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-strikes-track/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-feedback-timer/);
  assert.doesNotMatch(meetingsStyles, /\.ps-meetings-chat-error/);
});

testCase("mobile camera options replace the open chat sheet when the camera chevron is tapped", () => {
  const cameraMenuStart = meetingRoom.indexOf('const openDeviceMenu = useCallback');
  const cameraMenuEnd = meetingRoom.indexOf('const ', cameraMenuStart + 12);
  const cameraMenuHandler = meetingRoom.slice(cameraMenuStart, cameraMenuEnd);
  assert.match(cameraMenuHandler, /window\.matchMedia\("\(max-width: 760px\)"\)/);
  assert.match(cameraMenuHandler, /chatOpenRef\.current = false/);
  assert.match(cameraMenuHandler, /setChatOpen\(false\)/);
  assert.match(cameraMenuHandler, /setParticipantsOpen\(false\)/);
  assert.match(cameraMenuHandler, /setDeviceMenu\(menu\)/);
  assert.ok(cameraMenuHandler.indexOf('setChatOpen(false)') < cameraMenuHandler.indexOf('setDeviceMenu(menu)'));
  assert.match(meetingRoom, /\{chatOpen && \(/);
  assert.match(meetingRoom, /\{deviceMenu === "camera" && mountDeviceMenu\(/);
});

testCase("mobile camera and audio menus are portaled above the viewport-safe dock", () => {
  const portalMenus = meetingsStyles.slice(meetingsStyles.lastIndexOf("Device menus are portaled to body on desktop too"));
  assert.match(portalMenus, /\.ps-meetings-device-menu-portal[\s\S]*?position:fixed!important/);
  assert.match(portalMenus, /left:50%!important/);
  assert.match(portalMenus, /transform:translate3d\(-50%,0,0\)!important/);
  assert.match(meetingsStyles, /\.ps-meetings-device-menu-mobile-portal[\s\S]*?max-height:min\(48dvh,440px/);
});

testCase("mobile device menus are independent viewport portals and never resize the dock", () => {
  const componentPortal = meetingRoom.slice(meetingRoom.indexOf("const mountDeviceMenu"), meetingRoom.indexOf("const [soundboardOpen"));
  assert.match(componentPortal, /createPortal\(content, document\.body\)/);
  assert.doesNotMatch(componentPortal, /matchMedia/);
  const portalStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("Device menus are portaled to body on desktop too"));
  assert.match(portalStyles, /\.ps-meetings-device-menu-portal[\s\S]*?position:fixed!important/);
  assert.match(portalStyles, /left:50%!important/);
  assert.match(portalStyles, /transform:translate3d\(-50%,0,0\)!important/);
  assert.match(meetingsStyles, /\.ps-meetings-device-menu-mobile-portal[\s\S]*?width:min\(390px,calc\(100vw - 32px\)\)!important/);
});

testCase("meeting chat overlaps independent checks and atomically rate-limits plus inserts after moderation", () => {
  assert.match(meetingChatApi, /Promise\.all\(\[\s*supabase\.auth\.getUser\(\)[\s\S]*?from\("community_meeting_sessions"\)/);
  assert.match(meetingChatApi, /Promise\.all\(\[\s*authorized\.supabase\.rpc\([\s\S]*?can_send_community_meeting_message[\s\S]*?currentRestriction[\s\S]*?from\("community_member_profiles"\)/);
  const deterministicIndex = meetingChatApi.indexOf('moderate_community_meeting_message');
  const keruvIndex = meetingChatApi.indexOf('const keruvReview = await moderateKeruvMessageWithGemini');
  const atomicInsertIndex = meetingChatApi.indexOf('create_community_meeting_message');
  assert.ok(deterministicIndex >= 0 && deterministicIndex < keruvIndex);
  assert.ok(keruvIndex < atomicInsertIndex);
  assert.match(meetingChatAtomicMigration, /create or replace function public\.create_community_meeting_message/);
  assert.match(meetingChatAtomicMigration, /public\.consume_community_meeting_message_rate_limit\(p_user_id\)/);
  assert.match(meetingChatAtomicMigration, /insert into public\.community_meeting_messages/);
  assert.match(meetingChatAtomicMigration, /grant execute on function public\.create_community_meeting_message[\s\S]*?to service_role/);
});

testCase("slow meeting connections hold the astronaut at mid-route before its Earth approach", () => {
  assert.match(communitySpaceLoader, /animation:psCommunitySpaceAstronautToEarth 18s/);
  assert.match(communitySpaceLoader, /24% \{opacity:1;left:40cqw;top:34cqh/);
  assert.match(communitySpaceLoader, /58% \{opacity:1;left:40cqw;top:34cqh/);
  assert.match(communitySpaceLoader, /animation:psCommunitySpaceAstronautLanded 18s/);
  assert.match(communitySpaceLoader, /font-family:var\(--font-name-discord-display\)/);
  assert.match(meetingRoom, /SUSPENSIÓN TEMPORAL/);
  assert.match(meetingRoom, /disabled=\{!meetingSessionId \|\| chatMuted\}/);
  assert.match(meetingsStyles, /ps-meetings-chat-feedback-eyebrow/);
});

testCase("Meeting chat returns warning details on blocked posts and the actual expiry on a Rafael timeout", () => {
  assert.match(meetingChatApi, /const moderation = safeModerationFeedback\(deterministic\.data\)/);
  assert.match(meetingChatApi, /const moderation = safeModerationFeedback\(recorded\.data\)/);
  assert.match(meetingChatApi, /moderation\?\.timeout_applied/);
  assert.match(meetingChatApi, /restriction: \{ expires_at: expiresAt \}/);
  assert.match(meetingChatApi, /Se aplicó un silencio temporal por reincidencia/);
  assert.match(meetingRoom, /warning_count\?: number \| null/);
  assert.match(meetingRoom, /expiresAt: payload\?\.restriction\?\.expires_at \?\? moderation\?\.expires_at/);
});

testCase("meeting chat is a floating Zoom-style panel and never resizes the call gallery", () => {
  assert.match(meetingRoom, /className=\{"ps-meetings-chat-panel" \+ \(mobileSheetExpanded \? " is-expanded" : ""\)/);
  assert.match(meetingRoom, /role="log"/);
  assert.match(meetingRoom, /onSubmit=\{sendMeetingChat\}/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-panel \{[\s\S]*?position:absolute/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-panel \{[\s\S]*?backdrop-filter:blur/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-fullscreen \.ps-meetings-chat-panel/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-panel \{[\s\S]*?bottom:82px/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-fullscreen \.ps-meetings-chat-panel \{[\s\S]*?bottom:92px/);
  assert.match(meetingRoom, /setParticipantsOpen\(false\)/);
});

testCase("meeting toolbar and fullscreen topbar expose chat with unread count", () => {
  assert.match(meetingRoom, /<MessageCircle size=\{19\}\/>/);
  assert.match(meetingRoom, /chatUnread > 0/);
  assert.match(meetingRoom, /aria-label="Abrir chat de la reunión"/);
  assert.match(meetingRoom, /onClick=\{toggleChatPanel\}/);
  assert.match(meetingRoom, /onClick=\{toggleParticipantsPanel\}/);
});

testCase("desktop fullscreen removes duplicate chat and participant shortcuts from the topbar while keeping the dock", () => {
  const topbarStart = meetingRoom.indexOf('<header className={"ps-meetings-fullscreen-topbar"');
  const topbarEnd = meetingRoom.indexOf("</header>", topbarStart);
  const topbar = meetingRoom.slice(topbarStart, topbarEnd);
  assert.ok(topbarStart >= 0 && topbarEnd > topbarStart);
  assert.match(topbar, /onClick=\{toggleParticipantsPanel\}/);
  assert.match(topbar, /onClick=\{toggleChatPanel\}/);
  assert.match(topbar, /onClick=\{\(\) => void toggleFullscreen\(\)\}/);
  assert.match(meetingsStyles, /@media \(min-width:761px\)[\s\S]*?\.ps-meetings-room\.is-fullscreen \.ps-meetings-fullscreen-actions > button:nth-child\(-n\+2\)\s*\{\s*display:none!important;\s*\}/);
  assert.match(meetingRoom, /onClick=\{toggleChatPanel\}[\s\S]*?ps-meetings-control-count/);
  assert.match(meetingRoom, /onClick=\{toggleParticipantsPanel\}[\s\S]*?ps-meetings-control-count/);
});


testCase("meeting chat subscribes by session ID and only loads that session after the panel opens", () => {
  const realtimeStart = meetingRoom.indexOf("const historyChannel = supabase.channel(\"peakscore-meeting-chat-\"");
  const historyGate = meetingRoom.indexOf("if (!chatOpen || !meetingSessionId || chatHistoryLoadedRef.current) return;");
  assert.ok(realtimeStart >= 0 && historyGate > realtimeStart);
  const realtimeSetup = meetingRoom.slice(realtimeStart, historyGate);
  assert.match(realtimeSetup, /table: "community_meeting_messages"/);
  assert.match(realtimeSetup, /filter: "session_id=eq\." \+ meetingSessionId/);
  assert.match(meetingRoom, /\/api\/community\/meetings\/chat\?session_id=/);
  assert.match(meetingRoom, /chatHistoryLoadedRef\.current = true/);
});

testCase("meeting soundboard uses curated Freesound effects with local fallbacks", () => {
  for (const id of ["race-start", "race-countdown", "sad-trombone", "airhorn", "cricket", "applause", "ba-dum-tss"]) {
    assert.match(meetingRoom, new RegExp('id: "' + id + '"'));
  }
  assert.match(meetingRoom, /source: "\/meetings\/sounds\/applause\.mp3"/);
  assert.match(meetingRoom, /creator: "qubodup"/);
  assert.doesNotMatch(meetingRoom, /fallbackSource: "\/meetings\/sounds\/golf-clap\.mp3"/);
  assert.match(meetingRoom, /id: "sad-trombone", label: "Sad Trombone"/);
  assert.match(meetingRoom, /creator: "kirbydx"/);
  assert.match(meetingRoom, /source: "https:\/\/cdn\.freesound\.org\/previews\/175\/175409_1326576-hq\.mp3"/);
  assert.match(meetingRoom, /fallbackSource: "https:\/\/cdn\.freesound\.org\/previews\/362\/362206_6629901-hq\.mp3"/);
  // Los sonidos de aviso son locales; freesound solo se permite para el soundboard CC0.
  assert.doesNotMatch(meetingSounds, /https?:\/\//);
  assert.match(nextConfig, /media-src [^\n]*https:\/\/cdn\.freesound\.org/);
  assert.match(meetingRoom, /description: "Meme de trompeta triste · Wah wah"/);
  assert.doesNotMatch(meetingRoom, /id: "game-over"|id: "record-scratch"|label: "Scratch"/);
  assert.match(meetingRoom, /source: "\/meetings\/sounds\/airhorn\.mp3"/);
  assert.match(meetingRoom, /neopolitansixth/);
  assert.match(meetingRoom, /source: "\/meetings\/sounds\/race-start\.mp3"/);
  assert.match(meetingRoom, /source: "\/meetings\/sounds\/race-countdown\.mp3"/);
  assert.match(meetingRoom, /fallbackSource: "\/community\/ban\/audio\/apocalypse-trumpet\.mp3"/);
  assert.match(meetingRoom, /MEETING_SOUND_CATEGORIES/);
  assert.match(meetingRoom, /filteredMeetingSounds/);
  assert.match(meetingRoom, /recentSoundIds/);
  assert.match(meetingRoom, /function playPeakScoreSound\(soundId: SoundId, volume = 1\)/);
  assert.match(meetingRoom, /audio\.volume = Math\.max\(0, Math\.min\(1, volume\)\)/);
  assert.match(meetingRoom, /audio\.volume = 1/);
  assert.match(meetingRoom, /await fallback\.play\(\)/);
  assert.doesNotMatch(meetingRoom, /MEETING_EVENT_SOUND_FALLBACKS/);
});

testCase("meeting soundboard uses curated CC0 fail, applause and airhorn sources", () => {
  assert.match(meetingRoom, /https:\/\/freesound\.org\/people\/kirbydx\/sounds\/175409/);
  assert.match(meetingRoom, /https:\/\/freesound\.org\/people\/steel2008\/sounds\/231277/);
  assert.match(meetingRoom, /https:\/\/freesound\.org\/people\/qubodup\/sounds\/182571/);
  assert.match(meetingRoom, /https:\/\/freesound\.org\/people\/neopolitansixth\/sounds\/547020/);
  assert.doesNotMatch(meetingRoom, /MEETING_SOUND_FALLBACK_CREDIT|xtrgamr/);
  assert.match(meetingRoom, /license: "CC0"/);
});

testCase("meeting chat keeps moderation invisible and preserves the Zoom-style group composer", () => {
  assert.doesNotMatch(meetingRoom, /¿Quién puede ver sus mensajes\?/);
  assert.doesNotMatch(meetingRoom, /KÉRUV · Protección activa|ps-meetings-chat-guardian|Este chat aplica las reglas de convivencia/);
  assert.match(meetingRoom, /Chat de grupo de la reunión/);
  assert.match(meetingRoom, /placeholder="Escriba el mensaje aquí\.\.\."/);
  assert.doesNotMatch(meetingRoom, /Mensajes de este canal|Enter para enviar|Shift \+ Enter para saltar línea/);
  assert.doesNotMatch(meetingsStyles, /ps-meetings-chat-guardian/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-header \{[\s\S]*?border:0!important/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-composer \{[\s\S]*?border:0!important/);
  assert.match(meetingsStyles, /textarea:focus-visible[\s\S]*?box-shadow:none!important/);
});

testCase("participant gallery gives each member a deterministic color and an avatar-first visual treatment", () => {
  assert.match(meetingRoom, /function participantAccent\(identity: string\)/);
  assert.match(meetingRoom, /style=\{participantAccentStyle\(participant\.identity, participant\.isLocal\)\}/);
  assert.match(meetingRoom, /identity=\{participant\.identity\}/);
  assert.match(meetingsStyles, /\.ps-meetings-camera-tile\.is-audio-only[\s\S]*?var\(--meeting-participant-accent\)/);
  assert.match(meetingsStyles, /\.ps-meetings-avatar-image[\s\S]*?object-fit:cover/);
});


testCase("Freesound library credits CC0 crowd applause and Sad Trombone creators", () => {
  for (const creator of ["qubodup", "kirbydx", "vintprox", "steel2008", "neopolitansixth", "DJczyszy", "guitarguy1985"]) {
    assert.match(meetingRoom, new RegExp(creator));
  }
  assert.match(meetingRoom, /Ovación de público/);
  assert.match(meetingRoom, /Meme de trompeta triste · Wah wah/);
  assert.match(meetingRoom, /https:\/\/freesound\.org\/people\/kirbydx\/sounds\/175409/);
  assert.match(meetingRoom, /https:\/\/freesound\.org\/people\/steel2008\/sounds\/231277/);
  assert.doesNotMatch(meetingRoom, /record-scratch|game-over|f-r-a-g-i-l-e/);
});

testCase("Freesound playback no longer depends on WebAudio oscillator synthesis", () => {
  assert.doesNotMatch(meetingRoom, /AudioContext|createOscillator/);
  assert.match(meetingRoom, /new Audio\(sound\.source\)/);
});

testCase("Meeting connection errors expose only safe, actionable public messages", () => {
  const offlinePriorityStart = meetingRoom.indexOf("const browserIsOffline = typeof navigator !== \"undefined\" && navigator.onLine === false");
  const payloadErrorFallback = meetingRoom.indexOf(": payload?.error ||", offlinePriorityStart);
  assert.ok(offlinePriorityStart >= 0 && payloadErrorFallback > offlinePriorityStart, "offline detection must take priority over stale authentication errors");
  assert.match(meetingRoom, /"No hay conexión a Internet\. Comprueba tu conexión e inténtalo de nuevo\."/);
  assert.match(meetingRoom, /<p>\{error\}<\/p>/);
  assert.match(tokenRoute, /MEETING_SERVICE_UNAVAILABLE/);
  assert.doesNotMatch(tokenRoute, /error\.message/);
  assert.doesNotMatch(meetingRoom, /LIVEKIT_API_SECRET|LIVEKIT_API_KEY|SUPABASE_SERVICE_ROLE_KEY|PEAKSCORE_MEETINGS_ENABLED|\.env/);
  const publicFailureCalls = [...tokenRoute.matchAll(/return fail\(([\s\S]*?)\);/g)]
    .map(([, call]) => call)
    .join("\n");
  assert.doesNotMatch(publicFailureCalls, /LIVEKIT_|PEAKSCORE_|SUPABASE|\.env|migraci[oó]n/i);
});

testCase("Meeting POST restriction checks are scoped to the actual channel space", () => {
  assert.match(meetingChatApi, /currentRestriction\(authorized\.supabase, authorized\.channel\.space_id\)/);
});


testCase("soundboard no longer carries the retired golf-clap backup attribution", () => {
  assert.doesNotMatch(meetingRoom, /xtrgamr|Aplauso de respaldo temporal/);
  assert.match(meetingRoom, /creator: "qubodup"/);
});


testCase("the meeting enters with the participant popover closed", () => {
  assert.match(meetingRoom, /const \[participantsOpen, setParticipantsOpen\] = useState\(false\)/);
});

testCase("fullscreen shows the reference [red dot REC] badge, keeps EN VIVO and hides the dock backplate", () => {
  assert.match(meetingRoom, /ps-meetings-fullscreen-rec-mark/);
  assert.match(meetingRoom, /ps-meetings-fullscreen-rec-bracket/);
  assert.match(meetingRoom, /ps-meetings-fullscreen-rec-dot/);
  assert.match(meetingRoom, /no hay grabación activa/);
  assert.match(meetingRoom, /<span className="ps-meetings-fullscreen-live-label">EN VIVO<\/span>/);
  assert.doesNotMatch(meetingRoom, /<small>\{participants\.length\} \{participants\.length === 1 \? "participante"/);
  assert.match(meetingsStyles, /\.ps-meetings-fullscreen-rec-dot[\s\S]*?background:#f01838/);
  assert.match(meetingsStyles, /\.ps-meetings-fullscreen-rec-mark[\s\S]*?background:transparent!important/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-fullscreen \.ps-meetings-controls[\s\S]*?background:transparent!important/);
});

testCase("meeting chat sends optimistically through the existing moderated API", () => {
  assert.match(meetingRoom, /const optimisticId = "pending:" \+ window\.crypto\.randomUUID\(\)/);
  assert.match(meetingRoom, /pending: true/);
  assert.match(meetingRoom, /mergeMeetingChatMessage\(current, optimisticMessage\)/);
  assert.match(meetingRoom, /fetch\("\/api\/community\/meetings\/chat"/);
  assert.match(meetingChatApi, /moderateKeruvMessageWithGemini/);
});


testCase("meeting chat prevents duplicate sends and restores the draft after a rejected post", () => {
  assert.match(meetingRoom, /const \[chatSending, setChatSending\] = useState\(false\)/);
  assert.match(meetingRoom, /chatSendingRef\.current/);
  assert.match(meetingRoom, /if \(!body \|\| !meetingSessionId \|\| chatMuted \|\| chatSendingRef\.current\) return/);
  assert.match(meetingRoom, /finally \{\s*chatSendingRef\.current = false;\s*setChatSending\(false\);\s*\}/);
  assert.match(meetingRoom, /setChatDraft\(body\)/);
  assert.match(meetingRoom, /disabled=\{!chatDraft\.trim\(\) \|\| !meetingSessionId \|\| chatMuted \|\| chatSending\}/);
  assert.match(meetingChatApi, /moderateKeruvMessageWithGemini/);
});


testCase("meeting chat mirrors deterministic KÉRUV protections and the shared RAFAEL strike ledger", () => {
  for (const guard of [
    "keruv_text_has_adult_link",
    "keruv_text_has_explicit_adult_request",
    "keruv_text_has_multilingual_vulgarity",
    "keruv_text_has_suspicious_link",
    "keruv_text_has_external_link",
    "community_keruv_blocked_message_context",
    "keruv_normalize_chat_content",
    "private_information",
    "keruv_record_blocked_attempt",
  ]) {
    assert.ok(meetingModerationParityMigration.includes(guard), "Missing meeting moderation rule: " + guard);
  }
  assert.match(meetingModerationParityMigration, /rafael_classify_community_message\(v_body\)/);
  assert.match(meetingModerationParityMigration, /warning_limit', 3/);
  assert.match(meetingModerationParityMigration, /v_warning_count|warning_count/);
});

testCase("meeting chat blocks isolated sexual terms in social channels and removes repeated sexual bursts", () => {
  assert.match(meetingModerationParityMigration, /'pene','penes','vagina','vaginas'/);
  assert.match(meetingModerationParityMigration, /v_recent_sexual_term_count \+ 1 >= 3/);
  assert.match(meetingModerationParityMigration, /cleanup_sexual_burst/);
  assert.match(meetingModerationParityMigration, /delete from public\.community_meeting_messages candidate/);
  assert.match(meetingModerationParityMigration, /biologia\|anatomia\|salud/);
});

testCase("meeting moderation feedback uses a plain black card without warning emoji or shield icons", () => {
  assert.doesNotMatch(meetingRoom, /<Shield(?:Alert|Check)/);
  assert.doesNotMatch(meetingRoom, /ps-meetings-chat-feedback-icon/);
  assert.match(meetingsStyles, /ps-meetings-chat-feedback\.is-warning,[\s\S]*?background:#191b1f/);
  assert.match(meetingsStyles, /ps-meetings-chat-strikes-track > span[\s\S]*?background:linear-gradient\(90deg,#777f89,#aeb5be\)/);
});


testCase("meeting moderation feedback is visually integrated into the chat panel with no red side rail", () => {
  const integratedNotice = meetingsStyles.slice(meetingsStyles.lastIndexOf("Moderation notice integrated into the chat surface"));
  assert.match(integratedNotice, /\.ps-meetings-chat-feedback::before,[\s\S]*?display:none!important/);
  assert.match(integratedNotice, /border:0!important/);
  assert.match(integratedNotice, /border-radius:0!important/);
  assert.match(integratedNotice, /background:transparent!important/);
  assert.match(integratedNotice, /box-shadow:none!important/);
  assert.match(integratedNotice, /\.ps-meetings-chat-feedback-timer/);
});

testCase("meeting chat retains @everyone permissions and the shared 12-per-minute rate limit", () => {
  assert.match(meetingChatApi, /can_use_community_meeting_everyone/);
  assert.match(meetingChatApi, /COMMUNITY_EVERYONE_MENTION_FORBIDDEN/);
  assert.match(meetingChatApi, /create_community_meeting_message/);
  assert.match(meetingChatAtomicMigration, /consume_community_meeting_message_rate_limit\(p_user_id\)/);
  assert.match(meetingChatApi, /COMMUNITY_RATE_LIMIT/);
  assert.match(meetingPermissionAndRateMigration, /private\.community_founder_control/);
  assert.match(meetingPermissionAndRateMigration, /role_key = 'administrador'/);
  assert.match(meetingPermissionAndRateMigration, /private\.community_rate_limits/);
  assert.match(meetingPermissionAndRateMigration, /values \(p_user_id, 'message', v_window_start, 1\)/);
  assert.match(meetingPermissionAndRateMigration, /return v_count <= 12/);
  assert.match(meetingPermissionAndRateMigration, /auth\.jwt\(\) ->> 'role'/);
});


testCase("all meeting rooms block isolated sexual terms regardless of the voice channel slug", () => {
  assert.match(meetingAllRoomsSocialMigration, /Every meeting composer is a group-chat surface/);
  assert.match(meetingAllRoomsSocialMigration, /if not v_is_educational then/);
  assert.doesNotMatch(meetingAllRoomsSocialMigration, /if coalesce\(p_is_social_channel, false\) and not v_is_educational/);
  assert.match(meetingAllRoomsSocialMigration, /'pene','penes','vagina','vaginas'/);
});



testCase("mobile meeting VC uses a portrait gallery, mobile call header and tap-toggle touch controls", () => {
  assert.match(meetingRoom, /ps-meetings-mobile-topbar/);
  const mobileHeader = meetingRoom.match(/<header className="ps-meetings-mobile-topbar"[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.doesNotMatch(mobileHeader, /toggleFullscreen|ps-meetings-mobile-expand/);
  assert.match(meetingRoom, /className="ps-meetings-mobile-hide-fullscreen"/);
  assert.match(meetingRoom, /onClick=\{toggleParticipantsPanel\}/);
  assert.match(meetingRoom, /onClick=\{toggleChatPanel\}/);
  assert.match(meetingRoom, /matchMedia\("\(hover: none\), \(pointer: coarse\)"\)/);
  assert.match(meetingRoom, /onClick=\{\(\) => void toggleMicrophone\(\)\}/);
  assert.match(meetingRoom, /onClick=\{\(\) => void toggleCamera\(\)\}/);
  assert.match(meetingRoom, /onClick=\{leaveMeeting\}/);
  assert.match(meetingsStyles, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
  assert.match(meetingsStyles, /clamp\(260px,48dvh,465px\)/);
  assert.match(meetingsStyles, /aspect-ratio:\.68/);
  assert.match(meetingsStyles, /background:#17191c/);
  assert.match(meetingsStyles, /overflow-x:auto/);
});


testCase("meeting connection recovery uses a premium full-canvas editorial composition and the original moon 404 artwork", () => {
  assert.match(meetingRoom, /ps-meetings-connection-visual/);
  assert.match(meetingRoom, /ps-meetings-connection-copy/);
  assert.match(meetingRoom, /SpaceMoonErrorAnimation/);
  assert.match(meetingRoom, /No logramos conectar con la sala/);
  assert.match(meetingRoom, /onClick=\{\(\) => void connect\(\)\}>Volver a conectar/);
  assert.match(meetingRoom, /onClick=\{leaveMeeting\}>Salir de la sala/);
  assert.match(meetingsStyles, /\.ps-meetings-room:has\(\.ps-meetings-connection-error\)/);
  assert.match(meetingsStyles, /grid-template-columns:minmax\(0,1\.12fr\) minmax\(340px,\.88fr\)/);
  assert.match(meetingsStyles, /ps-meetings-connection-footer/);
});


testCase("mobile VC shows REC, keeps participant access in the header and removes its duplicate dock button", () => {
  assert.match(meetingRoom, /ps-meetings-mobile-state/);
  assert.match(meetingRoom, /ps-meetings-mobile-rec-mark/);
  assert.match(meetingRoom, /Indicador visual REC de la sala; no hay grabación activa/);
  const mobileHeader = meetingRoom.match(/<header className="ps-meetings-mobile-topbar"[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.match(mobileHeader, /REC/);
  assert.doesNotMatch(mobileHeader, /EN VIVO/);
  assert.match(meetingsStyles, /ps-meetings-controls > \.ps-meetings-control-group:has\(> button\[data-tooltip="Participantes"\]\)[\s\S]*?display:none!important/);
});

testCase("missing mobile camera and microphone devices use a five-second premium notice, not a persistent menu row", () => {
  assert.match(meetingRoom, /const showDeviceNotice = useCallback/);
  assert.match(meetingRoom, /}, 5_000\);/);
  assert.match(meetingRoom, /No encontramos una cámara conectada/);
  assert.match(meetingRoom, /No encontramos un micrófono conectado/);
  assert.doesNotMatch(meetingRoom, /No se encontraron cámaras\./);
  assert.doesNotMatch(meetingRoom, /No se encontraron micrófonos\./);
  assert.match(meetingRoom, /ps-meetings-device-notice/);
  assert.match(meetingsStyles, /@keyframes psMeetingDeviceNoticeLife/);
  assert.match(meetingsStyles, /ps-meetings-device-notice-copy/);
});

testCase("mobile microphone and camera options use separate premium dropdown controls", () => {
  assert.match(meetingsStyles, /ps-meetings-device-chevron \{[\s\S]*?width:29px[\s\S]*?height:36px[\s\S]*?border-radius:11px/);
  assert.match(meetingsStyles, /ps-meetings-split-control \{\s*gap:5px/);
  assert.match(meetingsStyles, /ps-meetings-control\.ps-meetings-leave/);
});



testCase("mobile call controls have independent black microphone and camera buttons without the grey split plate", () => {
  assert.match(meetingRoom, /" is-muted"/);
  assert.match(meetingRoom, /" is-camera-off"/);
  assert.match(meetingsStyles, /ps-meetings-split-control \{[\s\S]*?background:transparent!important/);
  assert.match(meetingsStyles, /ps-meetings-split-control \.ps-meetings-control,[\s\S]*?background:#050607!important/);
  assert.match(meetingsStyles, /\.ps-meetings-control\.is-muted[\s\S]*?color:#ec607c/);
});

testCase("mobile participants popover is positioned near the room header with subtle motion", () => {
  assert.match(meetingsStyles, /ps-meetings-content > \.ps-meetings-participants \{[\s\S]*?top:8px!important/);
  assert.match(meetingsStyles, /@keyframes psMeetingsMobileMenuIn/);
  assert.match(meetingsStyles, /ps-meetings-device-chevron\[aria-expanded="true"\] svg[\s\S]*?rotate\(180deg\)/);
});


testCase("meeting exposes real audio processing, camera quality, background blur and 720p screen-share controls", () => {
  assert.match(meetingRoom, /audioTrack\.applyConstraints\(nextSettings\)/);
  assert.match(meetingRoom, /echoCancellation: true/);
  assert.match(meetingRoom, /noiseSuppression: true/);
  assert.match(meetingRoom, /autoGainControl: true/);
  assert.match(meetingRoom, /Streaming \/ música/);
  assert.match(meetingRoom, /applyCameraQuality/);
  assert.match(meetingRoom, /restartTrack\(\{ resolution: CAMERA_CAPTURE_PRESETS\[preset\]\.resolution \}\)/);
  assert.match(meetingRoom, /Ahorro/);
  assert.match(meetingRoom, /Equilibrada/);
  assert.match(meetingRoom, /Alta/);
  assert.match(meetingRoom, /background-blur/);
  assert.match(meetingRoom, /blurRadius: mode === "blur" \? 14 : 28/);
  assert.match(meetingRoom, /ScreenSharePresets\.h720fps15/);
  assert.match(meetingsStyles, /\.ps-meetings-audio-presets/);
  assert.match(meetingsStyles, /\.ps-meetings-setting-row/);
  assert.match(meetingsStyles, /\.ps-meetings-camera-quality-grid/);
});


testCase("basic blur and cutout remain available to camera-enabled members while custom scenes respect room permissions", () => {
  assert.match(meetingRoom, /const isVirtualBackground = mode !== "none" && mode !== "cutout" && mode !== "blur" && mode !== "blur-strong"/);
  assert.match(meetingRoom, /const canApplyEffect = permissions\?\.canUseCamera[\s\S]*?permissions\.canUseBackgroundEffects/);
  assert.match(meetingRoom, /blurRadius: mode === "blur" \? 14 : 28/);
  assert.match(meetingRoom, /id: "blur", label: "Desenfoque"/);
  assert.match(meetingRoom, /id: "blur-strong", label: "Desenfoque intenso"/);
  assert.match(meetingRoom, /backgroundMode === option\.id/);
  assert.match(meetingMediaSettingsModal, /Los escenarios de la colección requieren permiso de sala/);
});

testCase("audio and camera menus use premium graphite controls without a microphone activity tile", () => {
  assert.doesNotMatch(meetingRoom, /ps-meetings-audio-signal|Actividad del micrófono|Voz detectada|Habla para comprobar la entrada/);
  assert.match(meetingRoom, /activeAudioInput === device\.deviceId \? " is-selected" : ""/);
  assert.match(meetingRoom, /activeAudioOutput === device\.deviceId \? " is-selected" : ""/);
  assert.match(meetingRoom, /activeVideoInput === device\.deviceId \? " is-selected" : ""/);
  assert.match(meetingRoom, /backgroundMode === option\.id \? " is-selected" : ""/);
  assert.match(meetingRoom, /cuando el navegador lo admite/);
  const premiumAvStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("PeakScore AV finish"));
  assert.notEqual(meetingsStyles.lastIndexOf("PeakScore AV finish"), -1);
  assert.match(premiumAvStyles, /width:min\(405px,calc\(100vw - 28px\)\)/);
  assert.match(premiumAvStyles, /\.ps-meetings-audio-presets button\.is-selected[\s\S]*?background:linear-gradient\(145deg,#3b424c,#30363f\)/);
  assert.match(premiumAvStyles, /\.ps-meetings-camera-quality-option\.is-selected[\s\S]*?border-color:#8d97a4/);
  assert.match(premiumAvStyles, /\.ps-meetings-background-option\.is-selected[\s\S]*?border-color:#939daa/);
  assert.match(premiumAvStyles, /outline:1px solid #b4bdc8!important/);
  assert.doesNotMatch(premiumAvStyles, /#8cdb70|#26362b|#80b86e|#9be37d|#00d4ff|#22d3ee/);
  assert.doesNotMatch(meetingsStyles, /ps-meetings-audio-signal|psMeetingsMicSignal/);
});

testCase("the VC chunk preserves the blue lobby and uses the dedicated Moon artwork for connection recovery", () => {
  // The lobby remains visible while the lazy LiveKit chunk resolves.
  // Connection recovery uses the dedicated Moon artwork inside the room.
  assert.match(communityPage, /loading: \(\) => null/);
  assert.doesNotMatch(communityPage, /CommunitySpaceJourneyLoader label="Conectando con la sala"/);
  assert.doesNotMatch(communityPage, /CommunitySpaceJourneyLoader label="Preparando PeakScore Community"/);
  assert.match(meetingRoom, /SpaceMoonErrorAnimation/);
  assert.match(meetingRoom, /No logramos conectar con la sala/);
  assert.doesNotMatch(meetingRoom, /fullCanvas/);
  assert.doesNotMatch(meetingRoom, /CommunityProfileLoader variant="meeting"/);
  assert.match(communitySpaceLoader, /ps-community-space-journey/);
  assert.match(communitySpaceLoader, /function EarthArtwork/);
  assert.match(communitySpaceLoader, /function MoonArtwork/);
});

testCase("mobile mic and camera split controls stay pure black and monochrome when switched off", () => {
  assert.match(meetingRoom, /ps-meetings-split-control" \+ \(microphoneEnabled \? " is-enabled" : " is-muted"\)/);
  assert.match(meetingRoom, /ps-meetings-split-control" \+ \(cameraEnabled \? " is-enabled" : " is-camera-off"\)/);
  const blackFinish = meetingsStyles.lastIndexOf("Final mobile AV finish");
  const monochromeFinish = meetingsStyles.lastIndexOf("Mobile AV: remove browser/focus speaking rings");
  assert.ok(blackFinish >= 0 && monochromeFinish > blackFinish);
  const finalMobileStyles = meetingsStyles.slice(monochromeFinish);
  assert.match(finalMobileStyles, /\.ps-meetings-split-control > \.ps-meetings-control\.is-muted,[\s\S]*?background:#000!important/);
  assert.match(finalMobileStyles, /\.ps-meetings-split-control > \.ps-meetings-control\.is-camera-off[\s\S]*?background:#000!important/);
  assert.match(finalMobileStyles, /color:#e8ebef!important/);
  assert.doesNotMatch(finalMobileStyles, /color:#ff6682!important/);
});


testCase("premium space loader moves slowly from the Moon and lands the astronaut on Earth's surface", () => {
  assert.match(communitySpaceLoader, /function EarthArtwork/);
  assert.match(communitySpaceLoader, /function MoonArtwork/);
  assert.match(communitySpaceLoader, /function AstronautArtwork/);
  assert.match(communitySpaceLoader, /psCommunitySpaceAstronautToEarth 18s/);
  assert.match(communitySpaceLoader, /left:calc\(100cqw - var\(--earth-right\) - var\(--earth-land-x\)\)/);
  assert.match(communitySpaceLoader, /top:calc\(100cqh - var\(--earth-bottom\) - var\(--earth-land-y\)\)/);
  assert.match(communitySpaceLoader, /24% \{opacity:1;left:40cqw;top:34cqh/);
  assert.match(communitySpaceLoader, /58% \{opacity:1;left:40cqw;top:34cqh/);
  assert.match(communitySpaceLoader, /psCommunitySpaceAstronautLanded 18s/);
  assert.match(communitySpaceLoader, /className="ps-community-space-earth-astronaut"/);
  assert.match(communitySpaceLoader, /--earth-size:clamp\(142px,18vw,248px\)/);
  assert.match(communitySpaceLoader, /--earth-size:clamp\(110px,34vw,160px\)/);
  assert.match(communitySpaceLoader, /--earth-land-x:clamp\(92px,28\.22vw,133px\)/);
  assert.match(communitySpaceLoader, /prefers-reduced-motion:reduce/);
  assert.match(communitySpaceLoader, /ps-community-space-moon-surface/);
  assert.match(communitySpaceLoader, /ps-community-space-earth-surface/);
  assert.match(communitySpaceLoader, /psCommunitySpaceMoonRotate 74s linear infinite/);
  assert.match(communitySpaceLoader, /psCommunitySpaceEarthRotate 96s linear infinite/);
  assert.match(communitySpaceLoader, /position:absolute;\s*inset:0/);
  assert.match(meetingsStyles, /\.ps-meetings-room:has\(\.ps-community-space-journey\)/);
  assert.match(meetingsStyles, /ps-meetings-connecting:has\(> \.ps-community-space-journey\)[\s\S]*?height:100%!important/);
  assert.match(meetingsStyles, /\.ps-meetings-lobby-astronaut \{[\s\S]*?overflow:hidden!important/);
});


testCase("mobile microphone and camera capsule, icon disc and chevron surfaces are all pure black", () => {
  const blackFinish = meetingsStyles.lastIndexOf("Final mobile AV finish");
  assert.notEqual(blackFinish, -1);
  const finish = meetingsStyles.slice(blackFinish);
  assert.match(finish, /\.ps-meetings-split-control,[\s\S]*?background:#000!important/);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-control,[\s\S]*?background:#000!important/);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-device-chevron,[\s\S]*?background:#000!important/);
  assert.match(finish, /border:1px solid #191919!important/);
  assert.doesNotMatch(finish, /border-left:1px solid #202020!important/);
  assert.doesNotMatch(finish, /border-right:1px solid #202020!important/);
  assert.match(finish, /color:#ff6682!important/);
  assert.match(finish, /box-shadow:none!important/);
});


testCase("mobile microphone and camera have no cyan focus ring or red muted state", () => {
  const monochrome = meetingsStyles.lastIndexOf("Mobile AV: remove browser/focus speaking rings");
  assert.notEqual(monochrome, -1);
  const finish = meetingsStyles.slice(monochrome);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-control\.is-muted[\s\S]*?background:#000!important/);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-control\.is-camera-off[\s\S]*?color:#e8ebef!important/);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-control:focus-visible[\s\S]*?outline:0!important/);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-control::before[\s\S]*?display:none!important/);
  assert.match(finish, /\.ps-meetings-split-control > \.ps-meetings-control\.is-speaking[\s\S]*?animation:none!important/);
  assert.match(finish, /box-shadow:none!important/);
});


testCase("meeting reactions are broadcast over LiveKit and displayed on each participant tile", () => {
  assert.match(meetingRoom, /MEETING_INTERACTION_TOPIC = "peakscore\.meetings\.interactions"/);
  assert.match(meetingRoom, /publishData\([\s\S]*?MEETING_INTERACTION_TOPIC[\s\S]*?reliable: true/);
  assert.match(meetingRoom, /topic === MEETING_INTERACTION_TOPIC\) handleMeetingInteraction/);
  assert.match(meetingRoom, /QUICK_MEETING_REACTIONS/);
  assert.match(meetingRoom, /MEETING_REACTION_PRESETS/);
  assert.match(meetingRoom, /MEETING_REACTION_GRID/);
  assert.match(meetingRoom, /ps-meetings-reaction-panel/);
  assert.match(meetingRoom, /ps-meetings-reaction-bursts/);
  assert.match(meetingRoom, /ps-meetings-reaction-burst/);
});

testCase("room turn request and short pause state is shared with room participants and visible in the roster", () => {
  assert.match(meetingRoom, /type MeetingPresenceState = \{ handRaised: boolean; away: boolean \}/);
  assert.match(meetingRoom, /toggleMeetingHand/);
  assert.match(meetingRoom, /toggleMeetingAway/);
  assert.match(meetingRoom, /MEETING_INTERACTION_TOPIC\) handleMeetingInteraction/);
  assert.match(meetingRoom, /ps-meetings-participant-presence/);
  assert.match(meetingRoom, /ps-meetings-roster-status/);
  assert.match(meetingRoom, /Pedir turno/);
  assert.match(meetingRoom, /Tomar una pausa/);
});

testCase("mobile participants and chat open as draggable bottom sheets", () => {
  assert.match(meetingRoom, /ps-meetings-mobile-sheet-backdrop/);
  assert.match(meetingRoom, /ps-meetings-sheet-grabber/);
  assert.match(meetingRoom, /onPointerDown=\{handleMobileSheetPointerDown\}/);
  assert.match(meetingRoom, /handleMobileSheetPointerUp\(event, "participants"\)/);
  assert.match(meetingRoom, /handleMobileSheetPointerUp\(event, "chat"\)/);
  assert.match(meetingRoom, /const dismissDistance = Math\.max\(76, Math\.min\(132, drag\.panel\.clientHeight \* 0\.18\)\)/);
  assert.match(meetingRoom, /const dismissByFlick = deltaY > 24 && velocityY >= 0\.65/);
  assert.match(meetingRoom, /if \(dismissByDistance \|\| dismissByFlick\)/);
  assert.match(meetingRoom, /if \(deltaY < -50 \|\| velocityY < -0\.45\) setMobileSheetExpanded\(true\)/);
  assert.match(meetingsStyles, /ps-meetings-mobile-sheet-backdrop \{[\s\S]*?position:fixed/);
  assert.match(meetingsStyles, /ps-meetings-participants,[\s\S]*?\.ps-meetings-chat-panel \{[\s\S]*?position:fixed!important/);
  assert.match(meetingsStyles, /touch-action:none/);
  assert.match(meetingsStyles, /-webkit-overflow-scrolling:touch/);
});

testCase("the reactions panel is available on desktop and mobile and supports emoji tone selection", () => {
  assert.match(meetingRoom, /data-tooltip="Reacciones"/);
  assert.match(meetingRoom, /onClick=\{toggleReactionsPanel\}/);
  assert.match(meetingRoom, /Tono de piel/);
  assert.match(meetingRoom, /dismissOnOutsidePointer/);
  assert.match(meetingRoom, /reactionTriggerRef/);
  assert.match(meetingRoom, /reactionPanelRef/);
  assert.doesNotMatch(meetingRoom, /Reacciona sin interrumpir la conversación|aria-label="Cerrar reacciones"/);
  assert.match(meetingsStyles, /\.ps-meetings-reaction-panel \{[\s\S]*?position:absolute/);
  assert.match(meetingsStyles, /ps-meetings-reaction-panel \{[\s\S]*?position:fixed!important/);
  assert.match(meetingsStyles, /psMeetingsReactionPanelIn/);
  assert.match(meetingsStyles, /psMeetingsMobileSheetIn/);
});


testCase("Windows microphone occupancy is distinguished from browser permission denial", () => {
  assert.match(meetingRoom, /MediaDeviceFailure\.DeviceInUse/);
  assert.match(meetingRoom, /Windows indica que esta entrada está en uso por otra aplicación/);
  assert.match(meetingRoom, /isMicrophoneCaptureBusy/);
  assert.match(meetingRoom, /setDeviceNotice\(null\)/);
});


testCase("microphone failures are explained without blaming another app and use the premium device dialog", () => {
  assert.match(meetingRoom, /Windows indica que esta entrada está en uso por otra aplicación/);
  assert.doesNotMatch(meetingRoom, /La cámara está ocupada por otra aplicación/);
  assert.doesNotMatch(meetingRoom, /Cierra Discord, Zoom, OBS/);
  assert.match(meetingRoom, /No se pudo activar el micrófono/);
  assert.match(meetingRoom, /Cambiar dispositivo/);
  assert.match(meetingRoom, /aria-label="Cerrar diálogo"/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-backdrop \{[\s\S]*?position:fixed/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-dialog \{[\s\S]*?background:radial-gradient/);
  assert.match(meetingsStyles, /backdrop-filter:blur\(9px\) saturate/);
});


testCase("microphone capture error uses a centered text-only dialog and no microphone pictogram", () => {
  const dialog = meetingRoom.slice(meetingRoom.indexOf("className=\"ps-meetings-device-error-dialog\""), meetingRoom.indexOf("className=\"ps-meetings-device-error-dialog\"") + 1800);
  assert.match(dialog, /role="dialog"/);
  assert.match(dialog, /aria-modal="true"/);
  assert.match(dialog, /Cambiar dispositivo/);
  assert.doesNotMatch(dialog, /MicOff|CameraOff|Volume2|<Mic|<Camera/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-backdrop[\s\S]*?place-items:center/);
  assert.match(meetingsStyles, /backdrop-filter:blur\(9px\)/);
});


testCase("meeting device error dialog is centered, text-only and has no internal divider", () => {
  const dialogStart = meetingRoom.indexOf('className="ps-meetings-device-error-dialog"');
  const dialog = meetingRoom.slice(dialogStart, dialogStart + 1500);
  assert.ok(dialogStart >= 0);
  assert.doesNotMatch(dialog, /DISPOSITIVO DE AUDIO|device-error-eyebrow/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-backdrop \{[\s\S]*?place-items:center/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-dialog::before \{[\s\S]*?display:none!important/);
  assert.match(meetingsStyles, /\.ps-meetings-device-error-actions \{[\s\S]*?border-top:0!important/);
});

testCase("meeting participants and chat use real bottom-sheet entrance animation on mobile", () => {
  const finalSheetStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("PeakScore meeting refinement"));
  assert.match(finalSheetStyles, /\.ps-meetings-participants,[\s\S]*?\.ps-meetings-chat-panel/);
  assert.match(finalSheetStyles, /animation:psMeetingsMobileSheetIn \.28s/);
  assert.match(finalSheetStyles, /from \{opacity:0;transform:translate3d\(0,calc\(100% \+ 20px\),0\)\}/);
  assert.match(meetingRoom, /ps-meetings-sheet-grabber/);
  assert.match(meetingRoom, /handleMobileSheetPointerUp\(event, "participants"\)/);
  assert.match(meetingRoom, /handleMobileSheetPointerUp\(event, "chat"\)/);
});

testCase("meeting chat stays visually quiet while history loads or has no messages", () => {
  assert.doesNotMatch(meetingRoom, /Cargando mensajes…/);
  assert.doesNotMatch(meetingRoom, /Empieza la conversación/);
  assert.doesNotMatch(meetingRoom, /Comparte un mensaje con las personas de esta sala/);
  assert.match(meetingRoom, /\{chatMessages\.map\(\(message\) => \(/);
});

testCase("founder, admins, moderators and professors can moderate remote meeting tracks through a server-validated route", () => {
  assert.match(tokenRoute, /canModerateParticipants = \["fundador", "administrador", "moderador", "profesor"\]/);
  assert.match(tokenRoute, /canModerateParticipants,/);
  assert.match(meetingRoom, /permissions\?\.canModerateParticipants === true/);
  assert.match(meetingRoom, /participant-media-control/);
  assert.match(meetingRoom, /setParticipantMedia\(participant\.identity, "microphone"/);
  assert.match(meetingRoom, /setParticipantMedia\(participant\.identity, "camera"/);
  assert.match(participantMediaApi, /isSameOriginMutation/);
  assert.match(participantMediaApi, /supabase\.auth\.getUser\(\)/);
  assert.match(participantMediaApi, /community_member_roles/);
  assert.match(participantMediaApi, /community_space_member_roles/);
  assert.match(participantMediaApi, /is_current_platform_admin/);
  assert.match(participantMediaApi, /TrackSource\.MICROPHONE/);
  assert.match(participantMediaApi, /TrackSource\.CAMERA/);
  assert.match(participantMediaApi, /mutePublishedTrack/);
});


testCase("remote media moderation reflects LiveKit track muted and unmuted events and disables unpublished tracks", () => {
  assert.match(meetingRoom, /RoomEvent\.TrackMuted, refreshRoom/);
  assert.match(meetingRoom, /RoomEvent\.TrackUnmuted, refreshRoom/);
  assert.match(meetingRoom, /getTrackPublication\(Track\.Source\.Microphone\)/);
  assert.match(meetingRoom, /getTrackPublication\(Track\.Source\.Camera\)/);
  assert.match(meetingRoom, /disabled=\{microphoneBusy \|\| !microphoneTrackPublished\}/);
  assert.match(meetingRoom, /disabled=\{cameraBusy \|\| !cameraTrackPublished\}/);
});


testCase("meeting controls use branded hover hints instead of browser title tooltips", () => {
  const controls = meetingRoom.slice(meetingRoom.indexOf('<div className="ps-meetings-controls">'), meetingRoom.indexOf('{reactionsOpen &&'));
  assert.match(controls, /data-tooltip=/);
  assert.match(controls, /Elegir entrada y salida de audio/);
  assert.match(controls, /Elegir cámara y calidad/);
  assert.doesNotMatch(controls, /title="(Micrófono|Cámara|Chat|React|Participantes|Más opciones|Compartir pantalla|Dispositivos de audio|Dispositivos de cámara)"/);
  assert.match(meetingsStyles, /PeakScore control hints/);
  assert.match(meetingsStyles, /\.ps-meetings-device-chevron\[data-tooltip\]::after/);
  assert.match(meetingsStyles, /inset 0 2px 0 rgb\(174 218 116 \/ 65%\)/);
});

testCase("reaction choices have visible Spanish names and PeakScore-specific visual treatment", () => {
  assert.match(meetingRoom, /aria-label="Señales rápidas"/);
  assert.match(meetingRoom, /aria-label="Reacciones de la reunión"/);
  assert.match(meetingRoom, /aria-label="Señales rápidas"/);
  assert.match(meetingRoom, /label: "Aplausos"/);
  assert.match(meetingRoom, /label: "Celebrar"/);
  assert.match(meetingRoom, /label: "Correcto"/);
  assert.match(meetingRoom, /const QUICK_MEETING_REACTIONS = \[/);
  assert.match(meetingRoom, /data-reaction-label=\{label\}/);
  assert.match(meetingsStyles, /PeakScore's own reaction language/);
  assert.match(meetingsStyles, /\.ps-meetings-reaction-option > small/);
  assert.match(meetingsStyles, /background:#070707!important/);
});

testCase("microphone error card is nudged right on desktop but remains centered on mobile", () => {
  const finalStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("PeakScore device recovery dialog"));
  assert.match(finalStyles, /\.ps-meetings-device-error-dialog \{\s*left:44px/);
  assert.match(finalStyles, /@media \(max-width:760px\)[\s\S]*?\.ps-meetings-device-error-dialog \{left:0\}/);
});


testCase("exit and fullscreen header buttons also use PeakScore hover tooltips, including disabled controls", () => {
  const fullscreenActions = meetingRoom.slice(meetingRoom.indexOf('className="ps-meetings-fullscreen-actions"'), meetingRoom.indexOf("</header>", meetingRoom.indexOf('className="ps-meetings-fullscreen-actions"')));
  assert.match(fullscreenActions, /data-tooltip=/);
  assert.doesNotMatch(fullscreenActions, /title="Chat de la reunión"|title="Salir de pantalla completa"/);
  const controlMarkup = meetingRoom.slice(meetingRoom.indexOf('<div className="ps-meetings-controls">'), meetingRoom.indexOf('{reactionsOpen &&'));
  assert.doesNotMatch(controlMarkup, /title="Salir de la reunión"/);
  assert.match(meetingsStyles, /\.ps-meetings-fullscreen-actions button\[data-tooltip\]::after/);
  assert.match(meetingsStyles, /\.ps-meetings-control\[data-tooltip\]:disabled::after \{opacity:\.94\}/);
});


testCase("mobile participants and chat are true bottom sheets with a live draggable grabber", () => {
  assert.match(meetingRoom, /handleMobileSheetPointerMove/);
  assert.match(meetingRoom, /onPointerMove=\{handleMobileSheetPointerMove\}/);
  assert.match(meetingRoom, /setPointerCapture\(event\.pointerId\)/);
  assert.match(meetingRoom, /setProperty\("--ps-meetings-sheet-drag-y"/);
  assert.match(meetingRoom, /"is-dragging"/);
  const finalSheetCss = meetingsStyles.slice(meetingsStyles.lastIndexOf("PeakScore mobile meeting sheets"));
  assert.match(finalSheetCss, /\.ps-meetings-content > \.ps-meetings-participants/);
  assert.match(finalSheetCss, /top:auto!important/);
  assert.match(finalSheetCss, /bottom:calc\(78px \+ env\(safe-area-inset-bottom,0px\)\)!important/);
  assert.match(finalSheetCss, /\.ps-meetings-sheet-grabber \{[\s\S]*?touch-action:none/);
});

testCase("meeting reactions use a compact PeakScore action rail with distinct names", () => {
  assert.match(meetingRoom, /aria-label="Señales rápidas"/);
  assert.match(meetingRoom, /Pedir turno/);
  assert.match(meetingRoom, /Tomar una pausa/);
  assert.match(meetingRoom, /data-reaction-label=\{label\}/);
  assert.match(meetingsStyles, /PeakScore mobile meeting sheets/);
  assert.match(meetingsStyles, /\.ps-meetings-reaction-presets > \.ps-meetings-reaction-option/);
  assert.match(meetingsStyles, /grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
});


testCase("mobile sheet entrance uses transform animation and releases it for direct finger tracking", () => {
  const finalSheetStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("PeakScore mobile meeting sheets"));
  assert.match(finalSheetStyles, /animation:psMeetingsMobileSheetIn \.28s/);
  assert.match(finalSheetStyles, /\.is-entered[\s\S]*?transform:translate3d\(0,var\(--ps-meetings-sheet-drag-y,0px\),0\)!important/);
  assert.match(finalSheetStyles, /\.is-dragging[\s\S]*?transition:none!important/);
});


testCase("reaction panel has a black surface, no visible heading or close icon, and dismisses from outside or the heart control", () => {
  assert.match(meetingRoom, /reactionPanelRef/);
  assert.match(meetingRoom, /reactionTriggerRef/);
  assert.match(meetingRoom, /dismissOnOutsidePointer/);
  assert.match(meetingRoom, /document\.addEventListener\("pointerdown", dismissOnOutsidePointer, true\)/);
  assert.match(meetingRoom, /event\.key !== "Escape"/);
  assert.doesNotMatch(meetingRoom, /Señales de sala|Reacciona sin interrumpir la conversación/);
  assert.doesNotMatch(meetingRoom, /aria-label="Cerrar reacciones"/);
  assert.match(meetingsStyles, /background:#070707!important/);
  assert.match(meetingsStyles, /backdrop-filter:none!important/);
});


testCase("meeting control hover labels use neutral black styling instead of green", () => {
  assert.match(meetingsStyles, /Neutral black tooltips/);
  assert.match(meetingsStyles, /\.ps-meetings-control\[data-tooltip\]::after[\s\S]*?background:#090909!important/);
  assert.match(meetingsStyles, /\.ps-meetings-control\[data-tooltip\]:hover::after[\s\S]*?background:#090909!important/);
  assert.match(meetingsStyles, /color:#f2f2f2!important/);
});


testCase("one downward swipe hides the whole mobile meeting sheet off-screen", () => {
  assert.doesNotMatch(meetingRoom, /mobileSheetMinimized|is-minimized|wasMinimized|setMobileSheetMinimized/);
  assert.match(meetingRoom, /deltaY >= dismissDistance/);
  assert.match(meetingRoom, /velocityY >= 0\.65/);
  assert.match(meetingRoom, /setMobileSheetDismissing\(panel\)/);
  assert.match(meetingRoom, /mobileSheetDismissing === "chat"/);
  assert.match(meetingsStyles, /One downward swipe hides the complete mobile sheet off-screen/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-panel\.is-dismissing/);
  assert.match(meetingsStyles, /transform:translate3d\(0,105%,0\)!important/);
});


testCase("opening either mobile meeting sheet clears the parked state from the previous sheet", () => {
  assert.match(meetingRoom, /const toggleChatPanel = useCallback/);
  assert.match(meetingRoom, /const toggleParticipantsPanel = useCallback/);
  assert.match(meetingRoom, /setMobileSheetDismissing\(null\)/);
});


testCase("chat body remains scrollable and only its grabber controls sheet dismissal", () => {
  const chatHistoryStart = meetingRoom.indexOf('className="ps-meetings-chat-history"');
  const chatHistory = meetingRoom.slice(chatHistoryStart, chatHistoryStart + 450);
  assert.doesNotMatch(chatHistory, /onPointerDown|onPointerMove|handleMobileSheetPointer/);
  assert.match(meetingRoom, /className="ps-meetings-sheet-grabber"[\s\S]{0,260}onPointerDown=\{handleMobileSheetPointerDown\}/);
  assert.match(meetingsStyles, /\.ps-meetings-room:has\(\.ps-meetings-mobile-topbar\) \.ps-meetings-chat-history[\s\S]*?overflow-y:auto!important/);
});


testCase("mobile sheet dismissal is state-driven and the drag originates only on the handle", () => {
  assert.match(meetingRoom, /setMobileSheetDismissing\(panel\)/);
  assert.match(meetingRoom, /mobileSheetDismissing === "chat"/);
  assert.match(meetingRoom, /mobileSheetDismissing === "participants"/);
  const chatMarkup = meetingRoom.slice(meetingRoom.indexOf('className={"ps-meetings-chat-panel"'), meetingRoom.indexOf('className={"ps-meetings-chat-panel"') + 2500);
  assert.match(chatMarkup, /className="ps-meetings-sheet-grabber"[\s\S]*?onPointerDown=\{handleMobileSheetPointerDown\}/);
  assert.doesNotMatch(chatMarkup.slice(chatMarkup.indexOf('className="ps-meetings-chat-history"'), chatMarkup.indexOf('className="ps-meetings-chat-history"') + 500), /onPointerDown|handleMobileSheetPointer/);
  assert.match(meetingsStyles, /position:fixed!important;[\s\S]*?z-index:220!important/);
  assert.match(meetingsStyles, /overscroll-behavior:contain!important/);
});


testCase("meeting mobile drawers have one state-driven transition handler each", () => {
  const participants = meetingRoom.slice(meetingRoom.indexOf('className={"ps-meetings-participants"'), meetingRoom.indexOf('className={"ps-meetings-participants"') + 1100);
  const chat = meetingRoom.slice(meetingRoom.indexOf('className={"ps-meetings-chat-panel"'), meetingRoom.indexOf('className={"ps-meetings-chat-panel"') + 900);
  assert.equal((participants.match(/onTransitionEnd=/g) ?? []).length, 1);
  assert.equal((chat.match(/onTransitionEnd=/g) ?? []).length, 1);
  assert.match(participants, /mobileSheetDismissing === "participants"/);
  assert.match(chat, /mobileSheetDismissing === "chat"/);
});

testCase("mobile member details sheet dismisses by swiping down from its dedicated handle", () => {
  assert.match(communityPage, /handleMobileMembersPointerDown/);
  assert.match(communityPage, /handleMobileMembersPointerMove/);
  assert.match(communityPage, /setMobileMembersDismissing\(true\)/);
  assert.match(communityPage, /onTransitionEnd=\{handleMobileMembersTransitionEnd\}/);
  assert.match(communityPage, /community-member-sheet-grabber/);
  assert.match(communityThemeStyles, /community-member-sidebar\.is-vertical-dismissing/);
  assert.match(communityThemeStyles, /community-mobile-member-track-y/);
  assert.match(communityThemeStyles, /touch-action:pan-y/);
});


testCase("community initial loading keeps the full-page Saturn loader separate from the VC journey loader", () => {
  const initialLoaderStart = communityPage.indexOf("if (loading) {");
  const accessGateStart = communityPage.indexOf("if (communityAccessRestriction)", initialLoaderStart);
  assert.ok(initialLoaderStart >= 0 && accessGateStart > initialLoaderStart);
  const initialLoader = communityPage.slice(initialLoaderStart, accessGateStart);
  assert.match(initialLoader, /CommunitySaturnLoader/);
  assert.doesNotMatch(initialLoader, /CommunitySpaceJourneyLoader/);
  assert.match(communityPage, /<CommunityMeetingRoom/);
  assert.match(meetingRoom, /SpaceMoonErrorAnimation/);
  assert.match(communitySpaceLoader, /function EarthArtwork/);
  assert.match(communitySpaceLoader, /function MoonArtwork/);
});

testCase("Earth, Moon and astronaut use distinct detailed vector artwork with no orbital line around the Moon", () => {
  assert.match(communitySpaceLoader, /psSpaceEarthOcean/);
  assert.match(communitySpaceLoader, /psSpaceEarthClip/);
  assert.match(communitySpaceLoader, /psSpaceLand/);
  assert.match(communitySpaceLoader, /psSpaceMoonSurface/);
  assert.match(communitySpaceLoader, /psSpaceVisor/);
  assert.doesNotMatch(communitySpaceLoader, /psSpaceMoonOrbit|moon-orbit/);
});


testCase("LiveKit styles load with the dynamically imported room, not in the global first-paint CSS", () => {
  assert.doesNotMatch(rootLayout, /community-meetings\.css/);
  assert.match(meetingRoom, /import ["']@\/app\/community-meetings\.css["']/);
  assert.match(communityPage, /const CommunityMeetingRoom = dynamic\(loadCommunityMeetingRoom, \{[\s\S]*?ssr: false[\s\S]*?loading:/);
  assert.match(communityPage, /isBackgrounded=\{isMeetingDocked\}/);
  assert.match(communityPage, /isChannelView=\{isMeetingChannel\}/);
  assert.match(meetingsStyles, /\.ps-meetings-room/);
});


testCase("navbar and OmegaX no longer block the root layout on authentication", () => {
  assert.doesNotMatch(rootLayout, /createClient|auth\.getUser|auth\.getSession|from\(["']profiles["']\)/);
  assert.match(rootLayout, /<GlobalNavbar\s*\/>/);
  assert.doesNotMatch(rootLayout, /<GlobalOrbyClassroomLauncher\s*\/>/);
  assert.match(globalNavbar, /aria-label="Preparando perfil"/);
  assert.match(globalNavbar, /supabase\.auth\.getSession\(\)/);
  assert.match(globalNavbar, /\.from\(["']profiles["']\)/);
  assert.match(globalNavbar, /\.select\(["']id,full_name,email,avatar_url,streak,coins["']\)/);
  assert.match(globalNavbar, /\.eq\(["']id["'], user\.id\)/);
  assert.doesNotMatch(globalNavbar, /Promise\.all\(\[/);
  assert.match(meetingRoom, /import [\"']@\/app\/community-meetings\.css[\"']/);
});


testCase("community neutral surfaces use black and the grey appearance swatch is removed", () => {
  assert.doesNotMatch(communityPage, /\{ id: "gray", label: "Gris"/);
  assert.doesNotMatch(communityPage, /appearanceMode === "gray"/);
  assert.match(communityThemeStyles, /\.community-member-sidebar\)\s*\{\s*background:#000!important/);
  assert.match(communityThemeStyles, /\.community-channel-link\.community-nav-active\)\s*\{\s*background:#0b0b0b!important/);
  assert.match(communityThemeStyles, /\.community-chat-add-menu\)\s*\{[\s\S]*?background:#050505!important/);
});

testCase("meeting microphone and camera controls use round black capsules and circular icon buttons", () => {
  const roundControls = meetingsStyles.slice(meetingsStyles.lastIndexOf("Rounded PeakScore media controls"));
  assert.match(roundControls, /border-radius:999px!important/);
  assert.match(roundControls, /\.ps-meetings-split-control > \.ps-meetings-control[\s\S]*?border-radius:50%!important/);
  assert.match(roundControls, /\.ps-meetings-split-control > \.ps-meetings-device-chevron[\s\S]*?border-radius:50%!important/);
});


testCase("camera cutout replaces the entire room background and media controls stay black", () => {
  assert.match(meetingRoom, /type BackgroundMode = "none" \| "cutout"/);
  assert.match(meetingRoom, /id: "cutout", label: "Eliminar fondo"/);
  assert.match(meetingRoom, /mode === "cutout"\s*\? CUTOUT_BACKGROUND_IMAGE/);
  assert.match(meetingRoom, /CUTOUT_BACKGROUND_IMAGE = "\/images\/camera-backgrounds\/black-cutout\.svg"/);
  assert.match(meetingRoom, /mode !== "cutout" && mode !== "blur"/);
  assert.doesNotMatch(meetingRoom, /option\.id === "cutout" && !permissions\?\.canUseBackgroundEffects/);
  assert.doesNotMatch(meetingMediaSettingsModal, /option\.id === "cutout" && !canUseBackgroundEffects/);
  const obsidianAv = meetingsStyles.slice(meetingsStyles.lastIndexOf("Final PeakScore AV palette"));
  assert.match(obsidianAv, /\.ps-meetings-room \.ps-meetings-control:not\(\.ps-meetings-leave\)[\s\S]*?background:#050505!important/);
  assert.match(obsidianAv, /\.ps-meetings-device-menu[\s\S]*?background:#050505!important/);
  assert.match(obsidianAv, /\.ps-media-settings-modal[\s\S]*?background:#050505!important/);
});

testCase("microphone and camera controls keep one fixed vertical baseline in both states", () => {
  assert.match(meetingsStyles, /Final VC control geometry[\s\S]*?height:76px!important/);
  assert.match(meetingsStyles, /\.ps-meetings-split-control\.is-enabled[\s\S]*?height:46px!important/);
  assert.match(meetingsStyles, /\.ps-meetings-split-control\.is-camera-off[\s\S]*?height:46px!important/);
  assert.match(meetingsStyles, /translate:0 0!important/);
  assert.match(meetingRoom, /pendingCameraEffectRef\.current = backgroundMode/);
  assert.match(meetingRoom, /setIsCameraStarting\(true\)/);
});

testCase("camera cutout uses confidence masks and temporal smoothing without a stuck processor", () => {
  assert.equal(packageJson.dependencies["@livekit/track-processors"], "0.9.0");
  assert.match(meetingRoom, /maskBlending: "alpha"/);
  assert.match(meetingRoom, /alphaRange: \[0\.05, 0\.45\]/);
  assert.match(meetingRoom, /temporalSmoothing: false/);
  assert.match(meetingRoom, /maxFps: 20/);
  assert.match(meetingRoom, /await processor\.switchTo\(\{ mode: "disabled" \}\)/);
  assert.match(meetingRoom, /await currentTrack\.stopProcessor\(\)\.catch/);
  assert.match(meetingRoom, /await room\.localParticipant\.setCameraEnabled\(false\)/);
  assert.match(meetingRoom, /await room\.localParticipant\.setCameraEnabled\(true/);
  assert.match(meetingRoom, /pendingCameraEffectRef\.current = backgroundMode/);
  assert.match(meetingRoom, /void applyBackgroundEffect\(pendingEffect\)/);
  assert.match(meetingRoom, /pendingCameraEffectTimerRef\.current = window\.setTimeout/);
  const toggleStart = meetingRoom.indexOf("const toggleCamera = useCallback");
  const toggleEnd = meetingRoom.indexOf("const retryMediaPermission", toggleStart);
  assert.ok(toggleStart >= 0 && toggleEnd > toggleStart);
  assert.doesNotMatch(meetingRoom.slice(toggleStart, toggleEnd), /await applyBackgroundEffect/);
  assert.match(meetingRoom, /void element\.play\(\)\.catch/);
});

testCase("Community Profile Studio imports its restored responsive base stylesheet", () => {
  assert.match(profileStudio, /@\/app\/community-editor-global\.css/);
  assert.match(communityEditorStyles, /\.ps-community-editor-overlay/);
  assert.match(communityEditorStyles, /\.ps-community-editor-v2/);
  assert.match(communityEditorStyles, /\.ps-community-editor-workspace/);
  assert.match(communityEditorStyles, /\.ps-community-editor-settings-sidebar/);
  assert.match(communityEditorStyles, /\.ps-community-editor-preview-column/);
  assert.match(communityEditorStyles, /@media \(max-width: 700px\)/);
  assert.match(communityEditorStyles, /\.ps-community-status-modal/);
});

testCase("mobile meeting controls use a compact iPhone-style dock without a visible horizontal scrollbar", () => {
  const iphoneDock = meetingsStyles.slice(meetingsStyles.lastIndexOf("iPhone-style mobile AV dock"));
  assert.match(iphoneDock, /\.ps-meetings-controlbar[\s\S]*?position:fixed!important/);
  assert.match(iphoneDock, /inset:auto auto calc\(env\(safe-area-inset-bottom,0px\) \+ 10px\) 50%/);
  assert.match(iphoneDock, /\.ps-meetings-controls[\s\S]*?border-radius:999px!important/);
  assert.match(iphoneDock, /backdrop-filter:blur\(22px\)/);
  assert.match(iphoneDock, /overflow-x:visible!important/);
  assert.match(iphoneDock, /scrollbar-width:none!important/);
  assert.match(iphoneDock, /\.ps-meetings-control-group > small[\s\S]*?display:none!important/);
  assert.match(iphoneDock, /\.ps-meetings-device-wrap[\s\S]*?width:clamp\(50px,14vw,58px\)!important/);
  assert.match(iphoneDock, /\.ps-meetings-device-chevron[\s\S]*?width:21px!important/);
  assert.match(iphoneDock, /@media \(max-width:380px\)/);
  assert.match(iphoneDock, /env\(safe-area-inset-bottom,0px\)/);
});

testCase("meeting chat automatically follows every new message like a live stream", () => {
  assert.match(meetingRoom, /const chatHistoryRef = useRef<HTMLDivElement \| null>\(null\)/);
  assert.match(meetingRoom, /<div ref=\{chatHistoryRef\} className="ps-meetings-chat-history"/);
  assert.match(meetingRoom, /history\.scrollTop = history\.scrollHeight/);
  assert.match(meetingRoom, /window\.requestAnimationFrame\(\(\) => \{/);
  assert.match(meetingRoom, /\}, \[chatOpen, chatMessages\]\)/);
  assert.doesNotMatch(meetingRoom, /chatEndRef|scrollIntoView\(/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-history[\s\S]*?overflow-anchor:none!important/);
  assert.match(meetingsStyles, /\.ps-meetings-chat-history::-webkit-scrollbar-thumb/);
});

testCase("mobile participants and chat sheets use true black surfaces throughout", () => {
  const blackMobileSheets = meetingsStyles.slice(meetingsStyles.lastIndexOf("Mobile participant and chat sheets: true black surfaces"));
  assert.match(blackMobileSheets, /\.ps-meetings-content > \.ps-meetings-participants[\s\S]*?background:#000!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-chat-panel[\s\S]*?background:#000!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-participant-list[\s\S]*?background:#000!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-participant-profile[\s\S]*?background:#000!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-chat-history[\s\S]*?background:#000!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-chat-composer[\s\S]*?background:#000!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-chat-composer textarea[\s\S]*?background:#050505!important/);
  assert.match(blackMobileSheets, /\.ps-meetings-chat-recipient-pill[\s\S]*?background:#050505!important/);
});

testCase("camera background removal is a Zoom-style switch and Rooftop is removed", () => {
  assert.match(meetingRoom, /role="switch"/);
  assert.match(meetingRoom, /aria-checked=\{backgroundMode === "cutout"\}/);
  assert.doesNotMatch(meetingRoom, /El desenfoque se procesa en tu equipo/);
  assert.match(meetingMediaSettingsModal, /Eliminar mi fondo/);
  assert.match(meetingMediaSettingsModal, /role="switch"/);
  assert.match(meetingsStyles, /\.ps-meetings-effect-toggle-row/);
  assert.match(meetingsStyles, /\.ps-media-settings-backdrop[\s\S]*?padding:16px 20px 16px clamp\(270px,26vw,430px\)!important/);
  assert.match(meetingsStyles, /\.ps-media-settings-modal[\s\S]*?width:min\(820px,100%\)!important/);
  assert.doesNotMatch(meetingRoom, /rooftop-exclusivo|Rooftop exclusivo/);
});

testCase("microphone and camera dropdowns are joined as one black pill without inner circles", () => {
  const joinedControls = meetingsStyles.slice(meetingsStyles.lastIndexOf("Joined microphone/camera split controls"));
  assert.match(joinedControls, /\.ps-meetings-split-control[\s\S]*?gap:0!important/);
  assert.match(joinedControls, /\.ps-meetings-split-control[\s\S]*?background:transparent!important/);
  assert.match(joinedControls, /\.ps-meetings-split-control > \.ps-meetings-control[\s\S]*?border-radius:999px 0 0 999px!important/);
  assert.match(joinedControls, /\.ps-meetings-split-control > \.ps-meetings-device-chevron[\s\S]*?border-radius:0 999px 999px 0!important/);
  assert.doesNotMatch(joinedControls, /border-right:1px solid #202020!important|border-left:1px solid #202020!important/);
  assert.match(joinedControls, /\.ps-meetings-split-control > \.ps-meetings-control[\s\S]*?background:#050505!important/);
  assert.match(joinedControls, /\.ps-meetings-split-control > \.ps-meetings-device-chevron[\s\S]*?background:#050505!important/);
  assert.match(joinedControls, /\.ps-meetings-room:has\(\.ps-meetings-mobile-topbar\) \.ps-meetings-device-wrap \.ps-meetings-split-control/);
  assert.match(joinedControls, /\.ps-meetings-room:has\(\.ps-meetings-mobile-topbar\) \.ps-meetings-device-wrap \.ps-meetings-split-control > \.ps-meetings-device-chevron[\s\S]*?border-radius:0 999px 999px 0!important/);
});

testCase("community profile studios, pickers and name controls use black neutral surfaces", () => {
  assert.match(profileStudio, /Obsidian community surfaces/);
  assert.match(profileStudio, /\.ps-community-avatar-picker-modal[\s\S]*?background:#050505!important/);
  assert.match(profileStudio, /\.ps-community-editor-savebar \.is-secondary[\s\S]*?background:#0a0a0a!important/);
  assert.match(memberProfileStyles, /Final community profile chrome/);
  assert.match(communityChatLiveStyles, /\.community-chat-role-more > summary[\s\S]*?background:#050505!important/);
  assert.match(nameStyleEditorStyles, /Obsidian controls for the Community name editor/);
  assert.match(nameStyleEditorStyles, /\.ps-community-name-effect-option[\s\S]*?background:#050505!important/);
});




testCase("memoized LiveKit participant data refreshes on name, metadata, attribute and permission events", () => {
  for (const event of [
    "ParticipantNameChanged",
    "ParticipantMetadataChanged",
    "ParticipantAttributesChanged",
    "ParticipantPermissionsChanged",
  ]) {
    assert.match(meetingRoom, new RegExp("RoomEvent\\." + event + ", refreshRoom"));
  }
});

testCase("meeting header panel state is synchronized without rerendering the full community page", () => {
  assert.match(communityPage, /meetingMobilePanelActionsRef = useRef/);
  assert.match(communityPage, /meetingMobileHeaderActionsRef = useRef/);
  assert.match(communityPage, /handleMeetingMobilePanelActionsChange = useCallback/);
  assert.doesNotMatch(communityPage, /setMeetingMobilePanelActions/);
  assert.match(communityPage, /data-meeting-panel="participants"/);
  assert.match(communityPage, /data-meeting-panel="chat"/);
});


testCase("mobile call header controls toggle their panels without being caught by outside dismissal", () => {
  const outsideStart = meetingRoom.indexOf("const handleOutsideMeetingPointer");
  const outsideEnd = meetingRoom.indexOf('document.addEventListener("pointerdown", handleOutsideMeetingPointer, true)', outsideStart);
  const outsideHandler = meetingRoom.slice(outsideStart, outsideEnd);
  assert.ok(outsideStart >= 0 && outsideEnd > outsideStart);
  assert.match(outsideHandler, /".community-meeting-mobile-header-actions"/);
  assert.match(outsideHandler, /"\[data-meeting-panel\]"/);
  assert.match(communityPage, /onClick=\{\(\) => meetingMobilePanelActionsRef\.current\?\.toggleParticipants\(\)\}/);
  assert.match(communityPage, /onClick=\{\(\) => meetingMobilePanelActionsRef\.current\?\.toggleChat\(\)\}/);
  assert.match(meetingRoom, /const next = !chatOpenRef\.current/);
  assert.match(meetingRoom, /const next = !participantsOpen/);
});

testCase("meeting notification sounds use a local gesture-unlocked Web Audio player", () => {
  for (const [id, file] of [
    ["member-join", "meeting-join.mp3"],
    ["member-leave", "meeting-leave.mp3"],
    ["microphone-on", "meeting-mic-on.mp3"],
    ["microphone-off", "meeting-mic-off.mp3"],
    ["camera-on", "meeting-mic-on.mp3"],
    ["camera-off", "meeting-camera-off.mp3"],
  ]) {
    assert.ok(meetingSounds.includes('"' + id + '": "/meetings/sounds/' + file + '"'));
  }
  assert.match(meetingSounds, /new window\.AudioContext\(\{ latencyHint: "interactive" \}\)/);
  assert.match(meetingSounds, /context\.resume\(\)/);
  assert.match(meetingSounds, /createBufferSource\(\)/);
  assert.match(meetingSounds, /createGain\(\)/);
  assert.doesNotMatch(meetingSounds, /new Audio\(/);
  assert.match(meetingRoom, /window\.setTimeout\(preloadMeetingEventSounds, 2200\)/);
  assert.match(meetingRoom, /playMeetingEventSound\(currentlyEnabled \? "microphone-off" : "microphone-on"\)/);
  assert.doesNotMatch(meetingRoom.slice(meetingRoom.indexOf("Activar audio de la reunión") - 900, meetingRoom.indexOf("Activar audio de la reunión")), /playMeetingEventSound/);
  assert.match(meetingRoom, /playMeetingEventSound\("camera-on"\)/);
  assert.match(meetingRoom, /playMeetingEventSound\("camera-off"\)/);
  assert.match(meetingRoom, /playMeetingEventSound\("member-join"\)/);
  assert.match(meetingRoom, /playMeetingEventSound\("member-leave"\)/);
  assert.match(communityPage, /primeMeetingEventSoundsForUserGesture\(\)/);
  assert.match(communityPage, /playMeetingEventSound\("member-join"\)/);
  assert.match(meetingRoom, /const leaveMeeting = useCallback\(\(\) => \{[\s\S]*?playMeetingEventSound\("member-leave"\)/);
  assert.ok(nextConfig.includes("media-src 'self' blob:"));
});

testCase("media permission retry delegates to LiveKit without opening and closing a probe track", () => {
  const retryStart = meetingRoom.indexOf("const retryMediaPermission");
  const retryEnd = meetingRoom.indexOf("const toggleScreenShare = useCallback", retryStart);
  const retryHandler = meetingRoom.slice(retryStart, retryEnd);
  assert.match(retryHandler, /await toggleMicrophone\(activeAudioInput \|\| undefined\)/);
  assert.match(retryHandler, /await toggleCamera\(\)/);
  assert.doesNotMatch(retryHandler, /getUserMedia|probeStream|\.stop\(\)/);
  assert.match(retryHandler, /setPermissionRetryBusy\(true\)/);
  assert.match(meetingRoom, /device-error-primary[\s\S]*?retryMediaPermission\("microphone"\)/);
  assert.match(meetingRoom, /Chrome recibió el permiso, pero no pudo abrir esta entrada de audio/);
  assert.match(meetingRoom, /Se permite /);
  assert.match(meetingRoom, /mediaPermissionDialog === "microphone" \? "No pudimos activar tu micrófono" : "No pudimos activar tu cámara"/);
  assert.match(meetingRoom, /Ver guía de solución/);
});

testCase("joining a voice channel plays its cue from the actual click gesture", () => {



  assert.match(communityPage, /onPointerDown=\{\(\) => \{[\s\S]{0,260}primeMeetingEventSoundsForUserGesture\(\);[\s\S]{0,160}prefetchMeetingJoinToken\(channel\.id\);/);
  assert.match(communityPage, /setMeetingJoinRequested\(true\);[\s\S]{0,180}primeMeetingEventSoundsForUserGesture\("member-join"\);[\s\S]{0,150}playMeetingEventSound\("member-join"\);/);

});


testCase("remote arrivals and departures play presence cues for everyone already connected to the room", async () => {
  const [joinCue, leaveCue] = await Promise.all([
    readFile(new URL("../public/meetings/sounds/meeting-join.mp3", import.meta.url)),
    readFile(new URL("../public/meetings/sounds/meeting-leave.mp3", import.meta.url)),
  ]);
  assert.ok(joinCue.byteLength > 0, "compressed join cue exists");
  assert.ok(leaveCue.byteLength > 0, "compressed leave cue exists");
  assert.match(meetingSounds, /"member-join": "\/meetings\/sounds\/meeting-join\.mp3"/);
  assert.match(meetingSounds, /"member-leave": "\/meetings\/sounds\/meeting-leave\.mp3"/);

  const connectedHandlerStart = meetingRoom.indexOf(".on(RoomEvent.ParticipantConnected");
  const disconnectedHandlerStart = meetingRoom.indexOf(".on(RoomEvent.ParticipantDisconnected", connectedHandlerStart);
  const handlersEnd = meetingRoom.indexOf(".on(RoomEvent.ActiveSpeakersChanged", disconnectedHandlerStart);
  assert.ok(connectedHandlerStart >= 0 && disconnectedHandlerStart > connectedHandlerStart && handlersEnd > disconnectedHandlerStart);
  const connectedHandler = meetingRoom.slice(connectedHandlerStart, disconnectedHandlerStart);
  const disconnectedHandler = meetingRoom.slice(disconnectedHandlerStart, handlersEnd);
  assert.match(connectedHandler, /!participant\.isLocal && isNewParticipant && participantSoundsReadyRef\.current/);
  assert.match(connectedHandler, /playMeetingEventSound\("member-join"\)/);
  assert.match(disconnectedHandler, /!participant\.isLocal && wasKnownParticipant && participantSoundsReadyRef\.current/);
  assert.match(disconnectedHandler, /playMeetingEventSound\("member-leave"\)/);

  // The initial participant hydration is treated as a baseline. Only after
  // Room.connect() resolves can later remote ParticipantConnected events sound.
  const connectResolved = meetingRoom.indexOf("await activeRoom.connect(payload.url, payload.token");
  const initialBaseline = meetingRoom.indexOf("knownParticipantIdentitiesRef.current = new Set(", connectResolved);
  assert.ok(connectResolved >= 0 && initialBaseline > connectResolved);
  assert.match(meetingRoom, /initialParticipantSyncCompletedRef\.current = true/);
  assert.match(meetingRoom, /participantSoundsReadyRef\.current = true/);
  assert.match(meetingRoom, /connectionState === ConnectionState\.Connected\s*&&\s*initialParticipantSyncCompletedRef\.current/);
  assert.match(meetingRoom, /connectionState === ConnectionState\.Reconnecting[\s\S]*?participantSoundsReadyRef\.current = false/);
});


testCase("participant join and leave cues play louder than the subtle interface sounds", () => {
  assert.match(meetingSounds, /"member-join": 0\.42/);
  assert.match(meetingSounds, /"member-leave": 0\.36/);
  assert.match(meetingSounds, /"member-join": 0\.42,[\s\S]*?"member-leave": 0\.36,[\s\S]*?"interface-click": 0\.22/);
  assert.match(meetingSounds, /"microphone-on": 0\.11/);
  assert.match(meetingSounds, /"camera-on": 0\.11/);
});


testCase("mobile room taps toggle the dock without swallowing outside-panel dismissal", () => {
  const start = meetingRoom.indexOf("const handleMeetingSurfacePointerDown");
  const end = meetingRoom.indexOf("const handleControlbarPointerEnter", start);
  const handler = meetingRoom.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(meetingRoom, /onPointerDown=\{handleMeetingSurfacePointerDown\}/);
  assert.match(handler, /matchMedia\("\(hover: none\), \(pointer: coarse\), \(max-width: 760px\)"\)/);
  assert.match(handler, /setControlsVisible\(\(visible\) => !visible\)/);
  assert.match(handler, /\.ps-meetings-reaction-panel/);
  assert.match(handler, /\.ps-meetings-controlbar/);
  assert.match(handler, /reactionsOpen \|\| deviceMenu !== null \|\| soundboardOpen \|\| moreMenuOpen \|\| chatOpen \|\| participantsOpen/);
});

testCase("local meeting nameplate stays centred when the mobile dock is hidden", () => {
  assert.match(meetingRoom, /participant\.isLocal && !microphoneEnabled && <MicOff/);
  assert.match(meetingRoom, /className=\{\"ps-meetings-camera-name\" \+ \(participant\.isLocal \? \" is-local\" \+ \(!microphoneEnabled \? \" is-muted\" : \"\"\) : \"\"\)\}/);
  assert.doesNotMatch(meetingRoom, /className=\{\"ps-meetings-camera-name\"[^\n]*is-controls-hidden/);
  const stableNameplate = meetingsStyles.slice(meetingsStyles.lastIndexOf("Stable mobile nameplate:"));
  assert.match(stableNameplate, /left:50%!important/);
  assert.match(stableNameplate, /transform:translate3d\(-50%,0,0\)!important/);
  assert.match(stableNameplate, /ps-meetings-camera-name\.is-local\.is-muted[\s\S]*?ps-meetings-camera-name\.is-local:not\(\.is-muted\)/);
  assert.match(stableNameplate, /bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 5px - 3vh\)!important/);
});

testCase("desktop microphone and camera icons use the shared jelly hover without changing touch controls", () => {
  assert.match(meetingsStyles, /@media \(hover:hover\) and \(pointer:fine\) and \(prefers-reduced-motion:no-preference\)[\s\S]*?ps-meetings-device-wrap[\s\S]*?psMeetingsControlJelly/);
  assert.match(meetingsStyles, /@media \(max-width:760px\), \(pointer:coarse\)[\s\S]*?\.ps-meetings-controlbar\.is-hidden[\s\S]*?opacity:0!important[\s\S]*?pointer-events:none!important/);
});


testCase("desktop microphone and camera jelly hover animates only the SVG glyph, never the button surface", () => {
  assert.match(meetingsStyles, /@keyframes psMeetingsDiscordJellyIcon[\s\S]*?18%\s*\{\s*scale:1\.14 \.84; rotate:-3deg/);
  assert.match(meetingsStyles, /\.ps-meetings-control:hover:not\(:disabled\) > svg[\s\S]*?animation:psMeetingsDiscordJellyIcon \.68s/);
  assert.match(meetingsStyles, /\.ps-meetings-control:hover:not\(:disabled\) \{[\s\S]*?animation:none!important[\s\S]*?scale:1!important/);
  assert.match(meetingsStyles, /@media \(min-width:761px\) and \(hover:hover\) and \(pointer:fine\) and \(prefers-reduced-motion:no-preference\)/);
  assert.match(meetingsStyles, /@media \(prefers-reduced-motion:reduce\)[\s\S]*?ps-meetings-device-wrap[\s\S]*?animation:none!important/);
  assert.doesNotMatch(meetingsStyles.slice(meetingsStyles.lastIndexOf("@keyframes psMeetingsDiscordJellyIcon")), /psMeetingsDiscordJellySurface/);
});

testCase("mobile dock clears reaction sheets and uses larger touch targets with compact device panels", () => {
  const mobileGeometry = meetingsStyles.slice(meetingsStyles.lastIndexOf("Mobile dock spacing pass:"));
  assert.match(mobileGeometry, /margin-bottom:-20px!important/);
  assert.match(mobileGeometry, /width:clamp\(44px,11\.8vw,50px\)!important/);
  assert.match(mobileGeometry, /bottom:calc\(100px \+ env\(safe-area-inset-bottom,0px\)\)!important/);
  assert.match(mobileGeometry, /width:min\(390px,calc\(100vw - 32px\)\)!important/);
  assert.match(mobileGeometry, /max-height:min\(48dvh,440px,calc\(100dvh - 180px\)\)!important/);
});

testCase("mobile device sheets have no close X and the control dock uses the desktop idle animation", () => {
  const finalMobileIdle = meetingsStyles.slice(meetingsStyles.lastIndexOf("Mobile popovers sit a little higher"));
  assert.match(finalMobileIdle, /\.ps-meetings-device-menu-mobile-head > button[\s\S]*?display:none!important/);
  assert.match(finalMobileIdle, /bottom:calc\(104px \+ env\(safe-area-inset-bottom,0px\)\)!important/);
  assert.match(finalMobileIdle, /transition:opacity \.24s ease,transform \.32s cubic-bezier\(\.2,\.8,\.2,1\)!important/);
  assert.match(finalMobileIdle, /transform:translate3d\(-50%,15px,0\)!important/);
  assert.doesNotMatch(finalMobileIdle, /transform:translate3d\(-50%,105%/);
  const outsideDismiss = meetingRoom.slice(meetingRoom.indexOf("const handleOutsideMeetingPointer"), meetingRoom.indexOf("const handleMobileSheetPointerDown"));
  assert.match(outsideDismiss, /\.ps-meetings-device-menu/);
  assert.match(outsideDismiss, /current\.deviceMenu !== null\) setDeviceMenu\(null\)/);
});

testCase("microphone and camera option panels are portaled outside the dock on every platform", () => {
  const portalStart = meetingRoom.indexOf("const mountDeviceMenu");
  const portalEnd = meetingRoom.indexOf("const [soundboardOpen", portalStart);
  const portalHelper = meetingRoom.slice(portalStart, portalEnd);
  assert.ok(portalStart >= 0 && portalEnd > portalStart);
  assert.match(portalHelper, /createPortal\(content, document\.body\)/);
  assert.doesNotMatch(portalHelper, /matchMedia/);
  assert.equal((meetingRoom.match(/ps-meetings-device-menu-portal/g) || []).length >= 2, true);
  const desktopPortal = meetingsStyles.slice(meetingsStyles.lastIndexOf("Device menus are portaled to body on desktop too"));
  assert.match(desktopPortal, /@media \(min-width:761px\)/);
  assert.match(desktopPortal, /\.ps-meetings-device-menu-portal[\s\S]*?position:fixed!important/);
});

testCase("device, soundboard and More popovers dismiss on outside pointer on desktop and mobile", () => {
  const start = meetingRoom.indexOf("const handleOutsideMeetingPointer");
  const end = meetingRoom.indexOf('document.addEventListener("pointerdown", handleOutsideMeetingPointer, true)', start);
  const handler = meetingRoom.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /\.ps-meetings-device-menu/);
  assert.match(handler, /\.ps-meetings-sound-wrap/);
  assert.match(handler, /\.ps-meetings-more-menu/);
  assert.match(handler, /current\.deviceMenu !== null\) setDeviceMenu\(null\)/);
  assert.match(handler, /current\.moreMenuOpen\) setMoreMenuOpen\(false\)/);
  assert.match(meetingRoom, /outsideMeetingStateRef = useRef/);
  assert.match(handler, /outsideMeetingStateRef\.current/);
  assert.doesNotMatch(handler, /window\.matchMedia/);

  assert.match(meetingRoom.slice(end, end + 260), /\}, \[\]\);/);
});

testCase("meeting outside-dismiss hook keeps a stable dependency tuple for Fast Refresh", () => {
  const start = meetingRoom.indexOf("const outsideMeetingStateRef = useRef");
  const effectStart = meetingRoom.indexOf("useEffect(() => {", start);
  const effectEnd = meetingRoom.indexOf("document.addEventListener(\"pointerdown\", handleOutsideMeetingPointer, true)", effectStart);
  const effect = meetingRoom.slice(effectStart, effectEnd);
  assert.ok(start >= 0 && effectStart > start && effectEnd > effectStart);
  assert.match(effect, /outsideMeetingStateRef\.current/);
  assert.match(meetingRoom.slice(effectEnd, effectEnd + 320), /\}, \[\]\);/);
});

testCase("screen-share video detects the first decoded frame across browsers", () => {
  assert.match(meetingRoom, /requestVideoFrameCallback/);
  assert.match(meetingRoom, /if \(!video\.requestVideoFrameCallback\) \{[\s\S]*?setTimeout\(pollForFirstFrame, 480\)/);
  assert.doesNotMatch(meetingRoom, /setInterval\(reportFirstFrame, 160\)/);
  assert.match(meetingRoom, /loadedmetadata/);
  assert.match(meetingRoom, /canplay/);
  assert.match(meetingRoom, /cancelVideoFrameCallback/);
  assert.match(meetingRoom, /}, 18000\)/);
  assert.match(meetingRoom, /createLocalScreenTracks/);
  assert.match(meetingRoom, /muted=\{screenShare\.isLocal\}/);
  assert.match(meetingRoom, /onFirstFrame=\{screenShare\.isLocal \? handleScreenShareFirstFrame : undefined\}/);
  assert.doesNotMatch(meetingRoom, /ps-meetings-local-share-status|Estás compartiendo tu pantalla/);
  assert.doesNotMatch(meetingRoom, /isLocalBrowserTabShare|efecto espejo/);
  assert.match(meetingRoom, /screenShareFocused/);
  assert.match(meetingRoom, /setFocusedScreenShareId/);
  assert.match(meetingRoom, /participantsOpen && !screenShareFocused/);
});

testCase("screen share fills the meeting stage while preserving its source aspect ratio", () => {
  const finalShareStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("Stable, presentation-grade screen-share stage"));
  assert.match(finalShareStyles, /\.ps-meetings-screen-share[\s\S]*?display:grid!important/);
  assert.match(finalShareStyles, /\.ps-meetings-screen-share > \.ps-meetings-video-surface[\s\S]*?position:absolute!important/);
  assert.match(finalShareStyles, /object-fit:contain!important/);
  assert.match(finalShareStyles, /\.ps-meetings-share-source-hint/);
});

testCase("meeting error card uses two columns so diagnostic text is not squeezed", () => {
  const finalShareStyles = meetingsStyles.slice(meetingsStyles.lastIndexOf("Stable, presentation-grade screen-share stage"));
  assert.match(finalShareStyles, /\.ps-meetings-error-card[\s\S]*?grid-template-columns:minmax\(0,1fr\) 28px!important/);
  assert.match(finalShareStyles, /\.ps-meetings-error-copy small[\s\S]*?overflow-wrap:anywhere!important/);
});


testCase("screen share is single-owner per call with server reservation and remote focus mode", async () => {
  const screenShareApi = await readFile(new URL("../app/api/community/meetings/screen-share/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const lockMigration = await readFile(new URL("../supabase/migrations/20261204232121_community_meeting_screen_share_lock.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  assert.match(screenShareApi, /supabase\.auth\.getUser\(\)/);
  assert.match(screenShareApi, /\.is\("screen_share_user_id", null\)/);
  assert.match(screenShareApi, /TrackSource\.SCREEN_SHARE/);
  assert.match(screenShareApi, /SCREEN_SHARE_NOT_IN_MEETING/);
  assert.match(screenShareApi, /SCREEN_SHARE_OCCUPIED/);
  assert.match(screenShareApi, /action !== "claim" && action !== "release"/);
  assert.match(lockMigration, /screen_share_user_id uuid references public\.profiles\(id\)/);
  assert.match(lockMigration, /screen_share_claimed_at timestamptz/);
  assert.match(meetingRoom, /screenShareTakenByAnother/);
  assert.match(meetingRoom, /is-focused/);
  assert.match(meetingsStyles, /\.ps-meetings-stage\.has-focused-screen-share/);
  assert.match(meetingsStyles, /\.ps-meetings-mini-tile \{[^}]*flex:0 0 164px/);
  assert.match(meetingsStyles, /\.ps-meetings-mini-placeholder/);
});


testCase("all regular community members can share a screen in voice rooms while the one-presenter reservation remains enforced", async () => {
  const screenShareApi = await readFile(new URL("../app/api/community/meetings/screen-share/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const memberScreenShareMigration = await readFile(new URL("../supabase/migrations/20261205010302_meeting_member_screen_share_and_private_professor_voice.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const voiceOnlyMigration = await readFile(new URL("../supabase/migrations/20261205010707_community_member_screen_share_voice_only.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));

  for (const role of ["fundador", "administrador", "moderador", "profesor", "docente", "estudiante", "miembro", "colaborador", "colaborador_preicfes"]) {
    assert.ok(tokenRoute.includes(`"${role}"`), `Meeting token fallback is missing ${role}`);
    assert.ok(screenShareApi.includes(`"${role}"`), `Screen-share reservation fallback is missing ${role}`);
    assert.ok(memberScreenShareMigration.includes(`'${role}'`), `Database screen-share defaults are missing ${role}`);
  }

  assert.match(tokenRoute, /if \(roleKeys\.size === 0\) roleKeys\.add\("miembro"\)/);
  assert.match(screenShareApi, /if \(roleKeys\.size === 0\) roleKeys\.add\("miembro"\)/);
  assert.match(tokenRoute, /if \(roleRowsError \|\| spaceRoleRowsError \|\| platformAdminError \|\| settingsError\)/);
  assert.match(memberScreenShareMigration, /alter column screen_share_roles set default/);
  assert.match(memberScreenShareMigration, /update public\.community_voice_channel_settings[\s\S]*?screen_share_roles = array\([\s\S]*?'miembro'/);
  assert.match(voiceOnlyMigration, /channel\.channel_type = 'voice'/);
  assert.match(voiceOnlyMigration, /channel\.channel_type = 'stage'[\s\S]*?'colaborador_preicfes'/);
  assert.match(voiceOnlyMigration, /if new\.channel_type = 'voice'[\s\S]*?elsif new\.channel_type = 'stage'/);
  assert.match(screenShareApi, /channel\.channel_type === "voice" \? DEFAULT_VOICE_SCREEN_SHARE_ROLES : DEFAULT_SCREEN_SHARE_ROLES/);
  assert.match(screenShareApi, /SCREEN_SHARE_OCCUPIED/);
  assert.match(meetingRoom, /updateScreenShareReservation\("claim"\)/);
});

testCase("private professors voice room is seeded under PROFESORES and is filtered by private-channel RLS", async () => {
  const memberScreenShareMigration = await readFile(new URL("../supabase/migrations/20261205010302_meeting_member_screen_share_and_private_professor_voice.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const privateChannelMigration = await readFile(new URL("../supabase/migrations/20261124230200_community_spaces_and_preicfes_isolation.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));

  assert.match(memberScreenShareMigration, /'voz-de-profesores'[\s\S]*?'Voz de profesores'[\s\S]*?'PROFESORES'[\s\S]*?true[\s\S]*?'voice'/);
  assert.match(memberScreenShareMigration, /private\.can_view_private_community_channel/);
  assert.match(privateChannelMigration, /assignment\.role_key in \('profesor',\s*'moderador',\s*'administrador'\)/);
  assert.match(privateChannelMigration, /assignment\.role_key in \('profesor','moderador','administrador'\)/);
  assert.match(communityPage, /channel\.channel_type === "voice"[\s\S]*?<Volume2 size=\{17\}\/>[\s\S]*?<LockKeyhole/);
  assert.match(communityPage, /activeChannel\.channel_type === "voice"[\s\S]*?<Volume2 size=\{21\}\/>[\s\S]*?<LockKeyhole/);
});

testCase("local screen sharing displays its own captured video instead of a text placeholder", () => {
  assert.match(meetingRoom, /<VideoSurface[\s\S]*?track=\{screenShare\.track\}[\s\S]*?muted=\{screenShare\.isLocal\}[\s\S]*?onFirstFrame=\{screenShare\.isLocal \? handleScreenShareFirstFrame : undefined\}/);
  assert.match(meetingRoom, /const handleScreenShareFirstFrame = useCallback/);
  const localPublishedStart = meetingRoom.indexOf(".on(RoomEvent.LocalTrackPublished");
  const localPublishedEnd = meetingRoom.indexOf(".on(RoomEvent.LocalTrackUnpublished", localPublishedStart);
  const localPublishedHandler = meetingRoom.slice(localPublishedStart, localPublishedEnd);
  assert.ok(localPublishedStart >= 0 && localPublishedEnd > localPublishedStart);
  assert.doesNotMatch(localPublishedHandler, /clearTimeout\(screenShareFirstFrameTimeoutRef/);
  assert.match(meetingRoom, /screenShareFirstFrameTimeoutRef\.current = window\.setTimeout/);
});


testCase("desktop floating voice dock shows only core controls, preserves the full avatar frame and can be dragged", () => {
  const headerStart = meetingRoom.indexOf('className="ps-meetings-backgrounded-header"');
  const headerEnd = meetingRoom.indexOf("</header>", headerStart);
  const dockHeader = meetingRoom.slice(headerStart, headerEnd);
  assert.ok(headerStart >= 0 && headerEnd > headerStart);
  assert.match(dockHeader, /onPointerDown=\{handleBackgroundedWindowPointerDown\}/);
  assert.match(dockHeader, /onPointerMove=\{handleBackgroundedWindowPointerMove\}/);
  assert.match(dockHeader, /onPointerUp=\{handleBackgroundedWindowPointerUp\}/);
  assert.match(dockHeader, /className="ps-meetings-backgrounded-return"/);
  assert.match(dockHeader, /aria-label="Volver a la sala de voz"/);
  assert.match(dockHeader, /<CornerUpLeft size=\{24\}/);
  assert.doesNotMatch(dockHeader, /<span>Volver a la sala/);
  assert.doesNotMatch(dockHeader, /EN LLAMADA|ps-meetings-fullscreen-rec-dot/);
  assert.match(meetingRoom, /const maxLeft = Math\.max\(8, window\.innerWidth - drag\.width - 8\)/);
  assert.match(meetingRoom, /const maxTop = Math\.max\(8, window\.innerHeight - drag\.height - 8\)/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-backgrounded \.ps-meetings-control-group:not\(\[data-mobile-av-control="microphone"\]\):not\(\[data-mobile-av-control="camera"\]\):not\(:has\(\.ps-meetings-leave\)\)/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-backgrounded \.ps-meetings-device-chevron\s*\{\s*display:none!important/);
  assert.match(meetingsStyles, /\.ps-meetings-room\.is-backgrounded:has\(\.ps-meetings-controlbar\.is-hidden\)[\s\S]*?padding-bottom:0!important/);
  assert.match(meetingsStyles, /@media \(max-width:760px\)[\s\S]*?\.ps-meetings-room\.is-backgrounded \{display:none!important\}/);
});

testCase("floating call uses a black stateful capsule and shows only the complete local profile", () => {
  assert.match(meetingRoom, /return isBackgrounded && typeof document !== "undefined"\s*\? createPortal\(meetingRoomSurface, document\.body\)/);
  assert.match(meetingRoom, /if \(isBackgrounded\) return participant\.isLocal/);
  assert.match(meetingRoom, /: galleryParticipants\.map\(\(participant\) => \{/);
  assert.match(meetingRoom, /!isBackgrounded && \(screenShare \|\| isScreenShareStarting\)/);
  assert.match(meetingRoom, /!isBackgrounded && screenShareFocused \? " has-focused-screen-share"/);
  const dock = meetingsStyles.slice(meetingsStyles.lastIndexOf("Backgrounded desktop dock: true black card"));
  assert.match(dock, /\.ps-meetings-room\.is-backgrounded[\s\S]*?background:#030405!important/);
  assert.match(dock, /\.ps-meetings-room\.is-backgrounded \.ps-meetings-backgrounded-header[\s\S]*?background:#030405!important/);
  assert.match(dock, /\.ps-meetings-room\.is-backgrounded \.ps-meetings-controls[\s\S]*?border-radius:999px!important[\s\S]*?background:#030405!important/);
  assert.match(dock, /data-mobile-av-control="microphone"[\s\S]*?\.ps-meetings-control\.is-active[\s\S]*?background:#10281a!important/);
  assert.match(dock, /\.ps-meetings-control\.is-muted[\s\S]*?background:#190b10!important/);
  assert.match(dock, /\.ps-meetings-control\.is-camera-off[\s\S]*?background:#111214!important/);
  assert.match(dock, /\.ps-meetings-camera-tile\.is-audio-only \.ps-meetings-avatar[\s\S]*?width:124px!important[\s\S]*?height:124px!important/);
  const finalAlignment = meetingsStyles.slice(meetingsStyles.lastIndexOf("Final floating-dock alignment:"));
  assert.match(finalAlignment, /:has\(\.ps-meetings-controlbar\.is-hidden\) \.ps-meetings-content[\s\S]*?padding:0!important/);
  const finalPolish = meetingsStyles.slice(meetingsStyles.lastIndexOf("Final floating call polish:"));
  assert.match(finalPolish, /\.ps-meetings-camera-name[\s\S]*?bottom:3px!important[\s\S]*?left:4px!important/);
  assert.match(finalPolish, /\.ps-meetings-controls[\s\S]*?padding:0!important[\s\S]*?border:0!important[\s\S]*?border-radius:0!important[\s\S]*?background:transparent!important[\s\S]*?box-shadow:none!important/);
  assert.match(finalAlignment, /data-mobile-av-control="microphone"[\s\S]*?width:36px!important[\s\S]*?height:36px!important/);
  assert.match(finalAlignment, /data-mobile-av-control="camera"[\s\S]*?width:36px!important[\s\S]*?height:36px!important/);
  assert.match(finalAlignment, /:has\(> \.ps-meetings-control\.ps-meetings-leave\)[\s\S]*?width:36px!important[\s\S]*?height:36px!important/);
});

testCase("blocked messages and images show sender-only Rafael feedback with progressive warnings", async () => {
  const messageRoute = await readFile(new URL("../app/api/community/messages/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const attachmentRoute = await readFile(new URL("../app/api/community/attachments/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const warningLedger = await readFile(new URL("../supabase/migrations/20261202143055_keruv_rafael_shared_blocked_attempts.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));
  const rafaelTimeoutOwner = await readFile(new URL("../supabase/migrations/20261202145505_rafael_owns_automatic_timeout_notice.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"));

  assert.match(messageRoute, /function buildPrivateRafaelFeedback/);
  assert.match(messageRoute, /moderation_feedback: moderationFeedback/);
  assert.match(messageRoute, /function buildKeruvBlockingNotice/);
  assert.match(messageRoute, /blocking_notice: buildKeruvBlockingNotice\(reason\)/);
  assert.match(messageRoute, /blocking_notice: buildKeruvBlockingNotice\(keruvBlockCopy\(key\)\)/);
  assert.match(messageRoute, /warning_limit: 3/);
  assert.match(messageRoute, /timeout_applied: timeoutApplied/);
  assert.match(messageRoute, /contains\("metadata", \{ source_message_id: messageId, target_user_id: userId \}\)/);
  assert.match(messageRoute, /if \(status\.restriction_type === "timeout"[\s\S]*?moderation_feedback:/);

  assert.match(attachmentRoute, /function buildAttachmentModerationFeedback/);
  assert.match(attachmentRoute, /moderation_feedback: moderationFeedback/);
  assert.match(attachmentRoute, /function buildKeruvAttachmentBlockingNotice/);
  assert.match(attachmentRoute, /blocking_notice: buildKeruvAttachmentBlockingNotice\(reason\)/);
  assert.match(attachmentRoute, /blocking_notice: buildKeruvAttachmentBlockingNotice\(keruvReason\)/);
  assert.match(attachmentRoute, /warning_limit: 3/);
  assert.match(attachmentRoute, /register_keruv_blocked_attempt/);

  assert.match(messageRoute, /function buildMiguelHoldFeedback/);
  assert.match(messageRoute, /moderation_feedback: buildMiguelHoldFeedback\("urgent"/);
  assert.match(messageRoute, /moderation_feedback: buildMiguelHoldFeedback\(\s*"new-member"/);
  assert.match(attachmentRoute, /function buildMiguelAttachmentHoldFeedback/);
  assert.match(attachmentRoute, /moderation_feedback: buildMiguelAttachmentHoldFeedback\("urgent"/);
  assert.match(attachmentRoute, /moderation_feedback: buildMiguelAttachmentHoldFeedback\("new-member"/);

  assert.match(communityPage, /let privateModerationFeedback: PrivateModerationFeedback \| null = null/);
  assert.match(communityPage, /privateModerationFeedback = payload\?\.moderation_feedback \?\? null/);
  assert.match(communityPage, /privateBlockingNotice = payload\?\.blocking_notice \?\? null/);
  assert.match(communityPage, /function appendPrivateGuardianNotice/);
  assert.match(communityPage, /id: "private-blocker-"/);
  assert.match(communityPage, /botKey: "keruv"/);
  assert.match(communityPage, /id: "private-moderation-"/);
  assert.match(communityPage, /isLocalOnlyNotice\?: boolean/);
  assert.match(communityPage, /isLocalOnlyNotice: true/);
  assert.match(communityPage, /item\.pending \|\| item\.isLocalOnlyNotice/);
  assert.match(communityPage, /feedback\.timeout_applied && feedback\.expires_at/);

  assert.match(warningLedger, /if v_warning_count < 3 then/);
  assert.match(warningLedger, /when v_warning_count = 3 then 10/);
  assert.match(warningLedger, /when v_warning_count = 4 then 60/);
  assert.match(warningLedger, /else 1440/);
  assert.match(rafaelTimeoutOwner, /'automated_by', 'rafael'/);
});


testCase("tablet VC limits media polling, pre-indexes gallery tracks and buffers hidden chat updates", () => {
  assert.match(meetingRoom, /if \(!video\.requestVideoFrameCallback\) \{[\s\S]*?setTimeout\(pollForFirstFrame, 480\)/);
  assert.doesNotMatch(meetingRoom, /setInterval\(reportFirstFrame, 160\)/);
  assert.match(meetingRoom, /cameraTrackByParticipant = useMemo/);
  assert.match(meetingRoom, /reactionsByParticipant = useMemo/);
  assert.match(meetingRoom, /roomRefreshFrameRef = useRef/);
  assert.match(meetingRoom, /if \(!mountedRef\.current \|\| roomRefreshFrameRef\.current !== null\) return;[\s\S]*?requestAnimationFrame/);
  assert.match(meetingRoom, /function defaultMeetingCameraQuality[\s\S]*?pointer: coarse[\s\S]*?\? "economy"/);
  assert.match(meetingRoom, /window\.setTimeout\(preloadMeetingEventSounds, 2200\)/);
  assert.match(meetingRoom, /on\(RoomEvent\.ConnectionQualityChanged, scheduleSpeakingRefresh\)/);
  assert.match(meetingRoom, /scheduleSpeakingRefresh = useCallback[\s\S]*?}, 180\)/);
  assert.match(meetingRoom, /on\(RoomEvent\.ActiveSpeakersChanged, scheduleSpeakingRefresh\)/);
  assert.match(meetingRoom, /queuedChatMessagesRef/);
  assert.match(meetingRoom, /if \(!chatOpenRef\.current\) \{[\s\S]*?queuedChatMessagesRef\.current/);
  assert.match(meetingRoom, /queuedChatDeletesRef/);

  const tabletRenderingBudget = meetingsStyles.slice(meetingsStyles.lastIndexOf("Tablet rendering budget."));
  assert.match(tabletRenderingBudget, /backdrop-filter:none !important/);
  assert.match(tabletRenderingBudget, /\.ps-meetings-camera-tile \{[\s\S]*?contain:layout paint/);
  assert.match(tabletRenderingBudget, /\.ps-meetings-sound-emoji \{[\s\S]*?animation:none !important[\s\S]*?will-change:auto !important/);

  const tabletReactionPlacement = meetingsStyles.slice(meetingsStyles.lastIndexOf("Tablet reaction placement:"));
  assert.match(tabletReactionPlacement, /bottom:calc\(138px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(tabletReactionPlacement, /bottom:124px/);
});


testCase("mobile meeting roster and chat popovers open below the global navbar and channel header", () => {
  const finalPopoverCss = meetingsStyles.slice(meetingsStyles.lastIndexOf("Mobile VC popovers: open below the fixed PeakScore navbar"));
  assert.match(finalPopoverCss, /ps-meetings-content > \.ps-meetings-participants[\s\S]*?top:calc\(env\(safe-area-inset-top,0px\) \+ 76px \+ 56px \+ 10px\)!important/);
  assert.match(finalPopoverCss, /ps-meetings-chat-panel[\s\S]*?top:calc\(env\(safe-area-inset-top,0px\) \+ 76px \+ 56px \+ 10px\)!important/);
  assert.match(communityChatLiveCss, /@media \(max-width:760px\)[\s\S]*?\.community-page \.community-chat-header-actions\.community-meeting-mobile-header-actions \{[\s\S]*?display:flex!important/);
});

testCase("mobile channel drawer and swipe curtain start below the fixed global navbar", () => {
  const finalDrawerCss = communityStyles.slice(communityStyles.lastIndexOf("The channel sheet starts below the global navbar"));
  assert.match(finalDrawerCss, /community-mobile-channels-open > \.community-sidebar[\s\S]*?top:76px!important/);
  assert.match(finalDrawerCss, /bottom:0!important|height:/);
  assert.match(finalDrawerCss, /community-mobile-channel-gesture::after[\s\S]*?top:76px!important/);
});


testCase("mobile solo VC profile lift is shared by light and dark global themes", () => {
  const liftStart = meetingsStyles.indexOf("Keep the solo VC profile aligned identically");
  assert.ok(liftStart >= 0, "the shared mobile solo-profile alignment rule must exist");
  const liftRule = meetingsStyles.slice(liftStart, liftStart + 460);
  assert.match(liftRule, /\.community-page \.ps-meetings-room:has\(\.ps-meetings-mobile-topbar\)/);
  assert.doesNotMatch(liftRule, /data-community-surface="light"/);
  assert.match(liftRule, /translate3d\(0,-60px,0\)!important/);
});

testCase("mobile VC popovers avoid heavy backdrop blur on touch devices", () => {
  const performanceRule = meetingsStyles.slice(meetingsStyles.lastIndexOf("Touch-device VC performance"));
  assert.match(performanceRule, /@media \(max-width:760px\) and \(hover:none\)/);
  assert.match(performanceRule, /\.ps-meetings-chat-panel[\s\S]*?backdrop-filter:none!important/);
  assert.match(performanceRule, /\.ps-meetings-participants[\s\S]*?backdrop-filter:none!important/);
});


testCase("light theme VC participant name stays white on a dark identity pill", () => {
  const whiteIdentityRule = meetingsStyles.slice(meetingsStyles.lastIndexOf("In the light global theme, keep the VC identity readable as white"));
  assert.match(whiteIdentityRule, /\.ps-meetings-camera-name[\s\S]*?background:rgb\(4 5 8 \/ 82%\)!important/);
  assert.match(whiteIdentityRule, /color:#ffffff!important/);
  assert.match(whiteIdentityRule, /-webkit-text-fill-color:#ffffff!important/);
  assert.match(whiteIdentityRule, /\.ps-meetings-camera-name-text/);
});

# PeakScore Community — Miguel Security Architecture

Status: first anti-raid containment layer implemented in `feat/founder-intro`.
This document maps public Discord safety concepts to PeakScore without copying Discord code or assuming Discord has unpublished detection rules.

## Guard boundaries

| Layer | Owner | Responsibility | Not responsible for |
|---|---|---|---|
| Account and access security | Miguel | Signup bursts, suspected join raids, temporary new-account containment, incident evidence and Founder alert | Profanity, link classification or ordinary conduct warnings |
| Message and content safety | Kérūv | External/suspicious links, private contact data, phone numbers, spam, repeated content, mention abuse and pre-publication content checks | Account bans or general join-velocity decisions |
| Conduct and moderation | Rafael | Harassment, threats, insults, intimidation, warning escalation and human review | CAPTCHA, signup verification or raid detection |

## Discord concepts and PeakScore mapping

### 1. Anti-raid / suspicious joining behaviour
Discord describes an Anti-Raid feature that uses machine learning to identify suspicious join patterns, alerts moderators and can require CAPTCHA for new members. PeakScore's first implementation is deterministic, not an ML classifier:
- Count newly created community profiles.
- Start a raid incident at 8 newly created accounts inside a rolling 120-second window.
- Keep the incident active for 15 minutes.
- While active, hold accounts created within the previous 20 minutes from writing in global community channels.
- Global-channel scope accepts PeakScore Community's explicit space ID (`00000000-0000-4000-8000-000000000001`) and the legacy null-space representation; private PreICFES spaces are excluded.
- Existing accounts and trusted staff roles are exempt.
- The hold covers message inserts and edits, comments, reactions and poll votes at the PostgreSQL layer.
- The affected account can read and sees its own expiry timer; only the Founder can inspect the incident details or resolve it.
- A Founder resolution requires a reason and is written to the private security audit.

Important limitation: the signal is based on creation of a community profile, not proof of malicious intent or a confirmed channel join. Legitimate signup campaigns could trigger it. Treat 8/120s as an initial conservative threshold and review the incident count before adjusting. Do not add automatic bans.

### 2. Verification levels and CAPTCHA
Discord exposes configurable verification levels, from email verification through account age/member-duration and phone verification. Discord's Anti-Raid flow can add CAPTCHA for suspected joins.

PeakScore already renders Cloudflare Turnstile on password registration and password login. The forms pass the challenge token to Supabase Auth for `signUp`, `signInWithPassword` and signup-code resend. The public site key is `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; the corresponding secret belongs in Supabase Auth CAPTCHA configuration and must never be exposed in the browser or committed to the repository.

That baseline challenge is not yet a Miguel-controlled, incident-only step-up:
1. Confirm the Turnstile site key in local development and Vercel, and confirm the matching secret/provider in Supabase Auth.
2. The current Google OAuth signup/login handlers do not pass the same client CAPTCHA token. Include OAuth in a verified step-up design before claiming every registration path is protected during an incident.
3. Add a risk-scoped challenge for new signup attempts when Miguel reports an active join incident, while keeping the existing password-flow CAPTCHA behavior unchanged until the replacement is verified.
4. Use progressive gates: read-only first, then message permissions after challenge completion.
5. Provide an accessible fallback and clear expiry/error handling.
6. Keep phone verification optional and do not collect/store phone numbers for raid scoring.

Do not mark adaptive CAPTCHA as active until the Auth provider configuration, site-key availability, OAuth path and incident-to-signup signal have been tested in staging.

### 3. Rules screening / first-time participation
Discord Rules Screening asks a new member to accept server rules before they can talk, react or DM.
PeakScore follow-up:
- Add a versioned rules-acceptance record tied to the member and community.
- Require acceptance before global message, reply, reaction, poll vote and attachment writes.
- Re-prompt only when the rules version changes.
- Keep classroom/PreICFES space rules separate from global community rules.
- Enforce the gate in database functions/RLS or trusted server routes, never only by hiding UI controls.

### 4. AutoMod / spam / keyword and mention controls
Discord AutoMod supports keyword rules, spam and mention-spam limits, configurable exclusions and moderator alerts. Discord documents that filters do not catch every kind of repeated/copy-paste spam.
PeakScore already assigns most content work to Kérūv:
- deterministic link and phone/contact checks;
- adult-content and suspicious-link controls;
- repeated/duplicate content and rapid-send limits;
- mass mention controls;
- Gemini context review where configured;
- server-side and database enforcement.

Follow-up improvements:
- Add configurable mention caps per role and channel, with Founder-only exceptions.
- Add per-channel burst limits and repeat-message similarity signals that complement the existing simple rate limiter.
- Give moderators an alert queue with the triggering rule and minimal evidence, not the full private message history by default.
- Keep the human review path for ambiguous/high-impact cases.

### 5. Permissions and blast-radius control
Use least privilege:
- Miguel reads/writes only private incident tables and its own system notices.
- Rafael and Kérūv keep their existing scoped message permissions.
- A global raid incident must not lock private class or PreICFES spaces.
- Founder is the only role that inspects and resolves Miguel incidents.
- Resolve/reopen actions must be audited; no automatic destructive action.


## Phase 2 — channel slowmode and administrative anomaly alerts

The following code is committed to `feat/founder-intro` in migration
`20261203004111_miguel_phase_two_security_controls.sql`. The ordered MIGUEL
migrations are applied to the connected Supabase production database. The
slowmode, admin-anomaly, urgent-hold tables and triggers, plus authenticated
hold/status RPCs, have been verified in PostgreSQL. The client-side countdown
and Founder interface still depend on deploying the matching application branch.

### 6. Channel slowmode
- The Founder can set channel slowmode from the channel editor: disabled, 5–60
  seconds, 2–30 minutes, 1 hour or up to 6 hours.
- PostgreSQL checks the last message by the same member in the same channel.
  An advisory transaction lock serializes concurrent sends so parallel
  requests cannot bypass the delay.
- Enforcement runs on message insertion in the database. Text messages and
  image posts use the same message table, so both paths receive the same rule.
- The API translates the database rejection into HTTP 429 with
  `retry_after_seconds`, allowing the chat to show a precise wait message.
- Founder, administrators, moderators and professors are exempt so they can
  intervene during an incident. This is a community policy choice, not a claim
  about Discord's internal implementation.
- Slowmode is configured per channel; it does not change permissions or
  freeze the entire community.

### 7. Suspicious administrative-change bursts
- Miguel watches a bounded set of high-impact administrative audit actions.
- Six or more sensitive changes by the same actor in a rolling 120-second
  window create a 15-minute private incident.
- The Founder dashboard can inspect and resolve the incident with a required
  note; opening and resolving it are written to the private audit.
- The alert does not ban, timeout, roll back or block an administrator. It asks
  the Founder to review the audit trail.
- Rows explicitly marked as automated are excluded, so Rafael's automatic
  moderation escalation is not counted as a human administrative-change burst.
- The incident evidence stores actor ID and action keys, not message contents,
  IP addresses, email addresses or phone numbers.
- The audit action-key validation uses a bounded format rule instead of a
  brittle short allow-list, preserving existing historical actions such as
  `member_banned`, `community_global_branding_updated` and
  `profile_cosmetic_purchased`.

## Phase 3 — autonomous urgent response and administrative containment

This response is active in the connected Supabase database through migration
`20261203004111_miguel_phase_two_security_controls.sql`. PostgreSQL creates
and enforces reversible global holds, and `get_my_miguel_global_hold()` exposes
only the authenticated member's own active hold. The RPC and its grants have
been verified; the client-side notice/countdown still requires the matching
`feat/founder-intro` application deployment.

### 8. Emergency response when the Founder is unavailable
- Rafael remains the classifier and removes the offending content. Miguel
  does not independently interpret free-form text or invent a new offence category.
  Rafael's high-threat warning is also adjusted so it no longer says that no
  automatic timeout occurred when Miguel has applied a reversible hold.
- A pre-persistence guard also runs Rafael's deterministic high-severity
  classifier on new messages, message edits and comments. When it finds an
  explicit `threat`, it records the case through KÉRUV's existing blocked-attempt
  ledger and stops the content before it is saved.
- When Rafael/KÉRUV records a `high` severity event in the `threat` category,
  a PostgreSQL trigger starts Miguel's emergency response in the same transaction.
- First explicit high-severity threat or KÉRUV-blocked private contact-data
  event in 30 days: a reversible 60-minute write hold in the global PeakScore
  Community. The phone guard supplies the signal only after its specific
  telephone/contact regex has matched and KÉRUV has blocked the post; arbitrary
  numbers do not trigger this path. The existing phone guard also covers edits:
  the edit RPC catches only its `KERUV_PHONE_NUMBER` signal, records the private
  event, leaves the original message unchanged, and reports the blocked edit to
  the client without storing the phone number.
- A repeat threat/contact-data event within 30 days: the global hold is
  extended to 24 hours.
- The hold blocks new messages, edits, comments, reactions and poll votes in
  the global community. The same person can still access PreICFES spaces and
  their classroom activity is not locked by this Miguel hold.
- An existing permanent ban/kick is not overwritten. The Founder account is
  exempt. Miguel never creates a ban or kick.
- The member receives a system notice and expiry state. Administrators and
  moderators receive the same incident notice. The Founder panel lists up to 25
  recent emergency actions so simultaneous incidents remain reviewable. The
  Founder can revoke an active hold with a required reason; the revocation is
  recorded in the private audit.
- The urgent-action log records the category, account ID, channel ID, timing,
  action and duration only. It does not copy the offending message, IP address,
  email address or phone number.

This is a reversible containment action, not a determination of guilt or a
substitute for human review. A false positive can be released by the Founder,
and every automatic action is retained for review.

### 9. Administrative-action containment
- Six or more sensitive administrative operations by the same account inside
  two minutes trigger a 15-minute administrative hold for that actor.
- Only high-impact changes are paused: role assignment, moderation actions,
  channel/category changes, and space/member administration. Ordinary chat,
  reading, and classroom participation continue.
- PostgreSQL checks the hold before the corresponding security-audit insert.
  Because the audit insert is part of each protected administrative transaction,
  raising the hold error rolls back the attempted change.
- Automated Rafael/Kérūv actions and the configured Founder account are
  excluded. Multiple suspicious actors are held independently under the same
  incident, and each is included in the private audit.
- The Founder dashboard records the alert and allows incident resolution.
  Miguel does not undo prior changes or permanently punish an administrator.

## Explicitly pending — do not advertise as active

- **DM restrictions:** the inspected schema and app routes do not currently
  contain a community direct-message system to protect. Add the rule when a
  real DM feature exists, with its own rate limits and private-chat policy.
- **Invitation pause:** the existing invitation action is limited to PreICFES
  spaces. Miguel must not disable those classroom invitations as a side effect
  of a global community incident. A global invitation system and its policy
  must exist before adding a global pause control.
- **Conditional CAPTCHA:** Supabase Auth CAPTCHA requires provider setup and a
  secret in the Auth project configuration, plus a client token in the signup
  flow. The current code does not dynamically toggle Turnstile from a Miguel
  incident. Verify Auth settings and test the Turnstile integration in staging
  before connecting it to a risk event.
- **Malware scanning:** chat attachments currently allow PNG/JPEG/WebP and pass
  through raster sanitization/re-encoding. That is not antivirus scanning and
  does not establish that arbitrary documents or archives are safe. Keep
  executable and untrusted document uploads disabled until a scanner and
  quarantine workflow are designed.
- **Database deployment:** the connected Supabase project's migration
  ledger includes the applied MIGUEL sequence
  `20261203004058`, `20261203004104`, `20261203004106`,
  `20261203004108`, `20261203004110` and
  `20261203004111`. Read-only production checks also confirm the expected
  private incident/hold tables and MIGUEL status/resolution RPCs exist.
  This verifies database objects, not that the matching client build is
  deployed or that the whole end-to-end feature has passed a staging incident
  simulation. The connected GitHub/Vercel status currently reports an account
  deployment block; do not claim the client rollout is complete until a
  successful deployment and smoke test are recorded.

## Operational safety and tuning

- Start with alerts and reversible holds, not bans.
- Measure false positives before lowering the threshold.
- Keep the event store minimal: account identifier and timestamp only, with a short rolling cleanup window.
- Avoid IP, user-agent, phone, email or message-body storage for the join-burst detector.
- Test with synthetic accounts in staging, including legitimate bursts, established members, trusted staff, private classrooms, concurrent signups, edits, replies, reactions, poll votes and attachments.
- Confirm the database migration has been applied and the Vercel build is healthy before enabling the feature for the whole community.

## Official Discord references

- Anti-Raid Protection: https://discord.com/safety/using-discord-the-basics
- AutoMod: https://support.discord.com/hc/en-us/articles/4421269296535-AutoMod-FAQ
- Verification Levels: https://support.discord.com/hc/en-us/articles/216679607-What-are-Verification-Levels
- Rules Screening: https://support.discord.com/hc/en-us/articles/1500000466882-Rules-Screening-FAQ
- Permissions: https://support.discord.com/hc/en-us/articles/206029707-Setting-Up-Permissions-FAQ

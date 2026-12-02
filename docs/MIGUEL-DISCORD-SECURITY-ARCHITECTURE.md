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
- Existing accounts and trusted staff roles are exempt.
- The hold covers message inserts and edits, comments, reactions and poll votes at the PostgreSQL layer.
- The affected account can read and sees its own expiry timer; only the Founder can inspect the incident details or resolve it.
- A Founder resolution requires a reason and is written to the private security audit.

Important limitation: the signal is based on creation of a community profile, not proof of malicious intent or a confirmed channel join. Legitimate signup campaigns could trigger it. Treat 8/120s as an initial conservative threshold and review the incident count before adjusting. Do not add automatic bans.

### 2. Verification levels and CAPTCHA
Discord exposes configurable verification levels, from email verification through account age/member-duration and phone verification. Discord's Anti-Raid flow can add CAPTCHA for suspected joins.
PeakScore does not yet have equivalent community-wide gatekeeping in this first layer. Follow-up design:
1. Verify email using the Auth provider's confirmed-email state before allowing participation, after verifying the current signup configuration.
2. Add a CAPTCHA/Turnstile challenge only for risky signup/join patterns, not every returning member.
3. Use progressive gates: read-only first, then message permissions after challenge completion.
4. Provide an accessible fallback and clear expiry/error handling.
5. Keep phone verification optional and do not collect/store phone numbers for raid scoring.

Do not ship this gate until the current Supabase email-confirmation and Turnstile configuration is confirmed in staging.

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

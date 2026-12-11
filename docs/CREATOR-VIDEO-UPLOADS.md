# Creator Studio: video upload and compression

## Upload path

1. The browser validates an MP4 or WebM source file up to 1 GiB.
2. A source already below the configured final limit is kept unchanged to avoid unnecessary quality loss.
3. Larger sources are converted in a dedicated Web Worker with Mediabunny and WebCodecs. The conversion prefers hardware acceleration, limits the long edge to 1280 pixels, keeps the aspect ratio, preserves the primary audio track and reports progress.
4. The converted file is written in chunks to the browser Origin Private File System (OPFS). This avoids holding a single 100–450 MiB output buffer in JavaScript memory.
5. Only the converted result is passed to the existing resumable TUS upload. The temporary OPFS file is removed after the upload completes or fails.

Compression is client-side. It does not consume server CPU or a paid encoding API. WebCodecs and OPFS support varies by browser; PeakScore shows an explanatory error instead of silently uploading the source or attempting a large RAM allocation when the required features are unavailable.

## Current Free-safe defaults

- `NEXT_PUBLIC_CREATOR_VIDEO_MAX_MB` defaults to `45`.
- Final files stay under the current 50 MB Supabase Free global cap.
- Creator's database storage budget is set to 700 MiB to leave room for other PeakScore files in the 1 GiB Free storage quota.
- If the configured cap would force a very low video bitrate, compression is refused rather than making equations, diagrams and board text unreadable.

## After upgrading the Supabase project to Pro

Do these steps together before increasing the app limit:

1. Supabase Dashboard → Storage → Settings: set the global file-size limit to **500 MB**.
2. Open the private `creator-content` bucket and set its own file-size limit to **500 MB**.
3. In Vercel, set `NEXT_PUBLIC_CREATOR_VIDEO_MAX_MB=450` for the desired environment and redeploy. The app clamps this setting at 450 MiB to keep margin under Storage's 500 MB cap.
4. Allocate a deliberate share of Pro storage to Creator. Example: reserve 80 GiB for Creator and leave remaining capacity for other PeakScore features:

   ```sql
   update private.creator_storage_budget
   set max_bytes = 85899345920, updated_at = now()
   where id = 1;
   ```

Supabase Pro has storage and egress quotas, not unlimited storage or bandwidth. Monitor usage and billing alerts before enabling large-scale uploads.

## Quality and operational notes

- The bitrate target is calculated from duration and the configured final file cap, leaving headroom for container data and audio.
- A long lesson that cannot fit with a reasonable minimum video bitrate is rejected with an explanation. Do not lower `MIN_VIDEO_BITRATE` merely to increase upload acceptance.
- TUS remains configured with 6 MiB chunks, retries and resume support. Compression runs before the asset is reserved because Supabase and the database record the final compressed size.
- Real-world performance still needs representative MP4/WebM tests on low-memory phones, laptops and desktops before promising processing times.


## Chispas and course-video publication policy

- Chispas publish immediately after their private upload is complete. Their row is also added to a separate human-rights audit queue; that queue does not block the feed.
- Each creator may publish at most **2 Chispas per Bogotá calendar day**.
- Each creator may publish at most **2 normal course videos per Bogotá calendar day**, with Free and Premium sharing the same allowance. Chispas use a separate allowance; document/material uploads do not consume either video allowance.
- The quota is enforced in PostgreSQL with a transaction-scoped advisory lock and a persistent ledger, so concurrent tabs cannot exceed the cap and deleting an item does not restore a slot.
- Human auditors review music/audio rights and visual rights after publication. A flagged upload can be taken down from its public surfaces.
- Creators must affirm that they own or have permission to use the video, music, audio, images and third-party clips. That declaration is not proof of a licence and does not guarantee that no later copyright claim can occur.
- No AI provider is treated as a copyright-clearance service. AI safety classification and speech transcription may assist a later workflow, but neither establishes ownership or a licence.

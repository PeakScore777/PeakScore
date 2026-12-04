# PeakScore Meetings — Freesound credits

The five additional preview MP3s are downloaded by `scripts/download-meeting-sounds.ps1` and hosted locally in this folder. Local hosting avoids external media/CSP playback errors.

| Sound | Creator | License | Source |
|---|---|---|---|
| Short trumpet fanfare | vintprox | CC0 | https://freesound.org/people/vintprox/sounds/854137/ |
| Race countdown, “3, 2, 1, go!” | steel2008 | CC0 | https://freesound.org/people/steel2008/sounds/231277/ |
| Sad trombone fail (“wah wah”) | kirbydx | CC0 | https://freesound.org/people/kirbydx/sounds/175409/ |
| Sad trombone backup (“you lose”) | TaranP | CC0 | https://freesound.org/people/TaranP/sounds/362206/ |
| Crowd applause | qubodup | CC0 | https://freesound.org/people/qubodup/sounds/182571/ |
| Vinyl record scratch | f-r-a-g-i-l-e | CC0 | https://freesound.org/people/f-r-a-g-i-l-e/sounds/483448/ |

The legacy golf-clap audio is only a temporary fallback while the real applause preview is imported. It is not a crowd ovation. Creator: xtrgamr, CC BY 4.0:
https://freesound.org/people/xtrgamr/sounds/257793/

Other retained CC0 samples: Airhorn by neopolitansixth (https://freesound.org/people/neopolitansixth/sounds/547020), Cricket by Sojan and Ba-dum-tss by DJczyszy.


## Live room notification cues — Qvantor (CC0), stored locally

The six short CC0 preview MP3s were downloaded from Freesound and committed into the PeakScore repository under `public/meetings/sounds/`. The call UI now loads these same-origin files; it does not request Freesound's CDN at runtime.

| Event | Sound | Duration | Local file | Freesound source | License |
|---|---|---:|---|---|---|
| Participant joins | UI Toast Notification | 0.632 s | `meeting-join.mp3` | https://freesound.org/people/Qvantor/sounds/878254/ | CC0 |
| Participant leaves | UI Pop-up Close | 0.497 s | `meeting-leave.mp3` | https://freesound.org/people/Qvantor/sounds/878252/ | CC0 |
| Microphone on | UI Toggle Switch On | 0.212 s | `meeting-mic-on.mp3` | https://freesound.org/people/Qvantor/sounds/878244/ | CC0 |
| Microphone off | UI Toggle Switch Off | 0.205 s | `meeting-mic-off.mp3` | https://freesound.org/people/Qvantor/sounds/878243/ | CC0 |
| Camera on | UI Panel Slide In | 0.331 s | `meeting-camera-on.mp3` | https://freesound.org/people/Qvantor/sounds/878250/ | CC0 |
| Camera off | UI Panel Slide Out | 0.262 s | `meeting-camera-off.mp3` | https://freesound.org/people/Qvantor/sounds/878251/ | CC0 |

All six effects come from the same creator and sound-design pack. Playback is handled by the local Web Audio player in `lib/community/meeting-sounds.ts`; the decoded buffers are cached for the active browser session.

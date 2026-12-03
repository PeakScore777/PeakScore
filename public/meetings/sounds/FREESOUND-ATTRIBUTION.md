# PeakScore Meetings — Freesound credits

The five additional preview MP3s are downloaded by `scripts/download-meeting-sounds.ps1` and hosted locally in this folder. Local hosting avoids external media/CSP playback errors.

| Sound | Creator | License | Source |
|---|---|---|---|
| Short trumpet fanfare | vintprox | CC0 | https://freesound.org/people/vintprox/sounds/854137/ |
| Race countdown, “3, 2, 1, go!” | steel2008 | CC0 | https://freesound.org/people/steel2008/sounds/231277/ |
| Fail trumpet fanfare | Wagna | CC0 | https://freesound.org/people/Wagna/sounds/242208/ |
| Crowd applause, about 120 people | Sadiquecat | CC0 | https://freesound.org/people/Sadiquecat/sounds/777709/ |
| Vinyl record scratch | f-r-a-g-i-l-e | CC0 | https://freesound.org/people/f-r-a-g-i-l-e/sounds/483448/ |

The legacy golf-clap audio is only a temporary fallback while the real applause preview is imported. It is not a crowd ovation. Creator: xtrgamr, CC BY 4.0:
https://freesound.org/people/xtrgamr/sounds/257793/

Other retained CC0 samples: Airhorn by pfranzen, Cricket by Sojan and Ba-dum-tss by DJczyszy.


## Live room notification cues (Freesound CC0)

The six meeting-event actions use locally hosted, short Freesound CC0 previews. Run `scripts/download-meeting-sounds.ps1` to fetch the MP3 assets into `public/meetings/sounds`.

| Event | Sound | Creator | Duration | License | Source |
|---|---|---|---:|---|---|
| Participant joins | UI Toast Notification | Qvantor | 0.632 s | CC0 | https://freesound.org/people/Qvantor/sounds/878254/ |
| Participant leaves | Chime Notification | Jofae | 0.323 s | CC0 | https://freesound.org/people/Jofae/sounds/380482/ |
| Microphone on | Click_9 | SignatureSoundsOrg | 0.473 s | CC0 | https://freesound.org/people/SignatureSoundsOrg/sounds/872341/ |
| Microphone off | Low_Hum_UI_Click_38 | SignatureSoundsOrg | 0.513 s | CC0 | https://freesound.org/people/SignatureSoundsOrg/sounds/881019/ |
| Camera on/off | Camera Shutter Click | Kodack | 1.562 s | CC0 | https://freesound.org/people/Kodack/sounds/271010/ |

The microphone on/off effects are separate, rather than a pitch-shifted copy of one clip. Camera on/off share one restrained shutter cue, with distinct playback levels and rates. All files are hosted locally after the download script runs, avoiding runtime dependency on the Freesound CDN.

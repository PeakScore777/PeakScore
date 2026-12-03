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


## Live room notification cues (Freesound CDN previews)

These short CC0 Freesound previews are used for call presence and local device-toggle feedback. They are loaded from the Freesound CDN at runtime; they are not part of the soundboard and do not add large audio files to the application bundle.

| Event | Sound | Creator | Duration | License | Source |
|---|---|---|---:|---|---|
| Participant joins | UI_Childrens_Game_Warm_09 | SignatureSoundsOrg | 0.90 s | CC0 | https://freesound.org/people/SignatureSoundsOrg/sounds/882974/ |
| Participant leaves | UI_Childrens_Game_Warm_08 | SignatureSoundsOrg | 0.68 s | CC0 | https://freesound.org/people/SignatureSoundsOrg/sounds/882973/ |
| Microphone on/off | Starry_UI_Click_65 | SignatureSoundsOrg | 1.00 s | CC0 | https://freesound.org/people/SignatureSoundsOrg/sounds/876012/ |
| Camera on/off | Camera Shutter | roachpowder | 0.295 s | CC0 | https://freesound.org/people/roachpowder/sounds/170229/ |

Soundboard playback remains locally hosted. These presence/device cues use low playback volumes and distinct playback rates to keep the two states in each pair recognizable without adding separate audio assets.

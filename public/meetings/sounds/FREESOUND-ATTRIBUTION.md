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


## Live room notification cues — Qvantor (CC0)

PeakScore plays these six short CC0 UI sounds directly from Freesound's CDN. The application's Content Security Policy explicitly allows the Freesound media host. The client preloads the six clips, then unlocks playback after a user gesture through LiveKit's `Room.startAudio()`. They are intentionally not duplicated into the soundboard download script.

| Event | Sound | Duration | Freesound source | License |
|---|---|---:|---|---|
| Participant joins | UI Toast Notification | 0.632 s | https://freesound.org/people/Qvantor/sounds/878254/ | CC0 |
| Participant leaves | UI Pop-up Close | 0.497 s | https://freesound.org/people/Qvantor/sounds/878252/ | CC0 |
| Microphone on | UI Toggle Switch On | 0.212 s | https://freesound.org/people/Qvantor/sounds/878244/ | CC0 |
| Microphone off | UI Toggle Switch Off | 0.205 s | https://freesound.org/people/Qvantor/sounds/878243/ | CC0 |
| Camera on | UI Panel Slide In | 0.331 s | https://freesound.org/people/Qvantor/sounds/878250/ | CC0 |
| Camera off | UI Panel Slide Out | 0.262 s | https://freesound.org/people/Qvantor/sounds/878251/ | CC0 |

All six effects come from the same creator and sound-design pack. Their separate clips and matching design keep the call notifications distinct without using a physical camera shutter.

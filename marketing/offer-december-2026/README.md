# December 2026 photoshoot offer

The owner's poster (`poster.png`), turned into a 12-second Story/Reel video (`offer-story.mp4`, 1080x1920) with original music.

Animation: the studio name and title fade in, the studio photo with "$40 / 1-hour session" zooms gently into place, a soft light sweeps across "$40", then the three offer lines, the location and the WhatsApp line appear one by one. The last seconds hold the full poster.

Music: an original piece made in code (`music.py`): soft electric piano, warm pad, light drums, a bell when the light crosses "$40". Nobody else owns it, so Instagram will not mute or flag it. When posting a Story, leave Instagram's music sticker off so it doesn't play over this one.

To render again (for example after the poster changes): `node render.js silent.mp4`, `python3 music.py music.wav`, then `ffmpeg -i silent.mp4 -i music.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-16:TP=-1.5 -c:a aac -b:a 192k -shortest offer-story.mp4`. `pricemask.png` marks the "$40" letters for the light sweep; make it again if the price moves.

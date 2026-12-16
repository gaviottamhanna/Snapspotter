# SnapSpotter social ad (features)

`snapspotter-ad.mp4`: 1080×1920, 30 fps, about 20 seconds, with original music. For Reels, TikTok and Stories.

No photos of people (owner's request, 13 Dec 2026): only the app's own screens and feature cards drawn with the app's real texts and colours.

1. Logo: "Everything for your shoot in Lebanon, in one app."
2. 01 Discover photo spots (real Explore screen, zooms into Hidden Gems)
3. 02 Search the way you type ("3anjar" → Anjar Umayyad City)
4. 03 Catch the best light (Light and weather: sun compass, golden hour, sunset, forecast)
5. 04 Book on WhatsApp (real studio page, tap on "Book on WhatsApp")
6. 05 Share hidden gems (50 points per gem, 100/250/500 points → 10/25/50% off)
7. 06 Photo Shop (sell photos, sell equipment, rent equipment)
8. 07 Find photography jobs (example jobs)
9. End card: "Find your spot in Lebanon.", "Download now, it's free", App Store and Google Play buttons, "In English and Arabic"

Music: made in code by `music.py` (116 BPM). Nobody else owns it, so Instagram will not mute it. Don't add Instagram music on top.

Make it again: `python3 music.py music.wav && node ad.js` (Playwright + ffmpeg). Stills only: `STILLS=7,10.5,14.5 node ad.js`.
For posting once the app is live in both stores. A copy for Instagram is in `marketing/instagram/reel-download.mp4`.

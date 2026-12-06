# Gaviotta Studios website

One file: `index.html`. Open it in any browser. It works in English and Arabic (button top right).

## Things to edit (top of the `<script>` at the bottom of index.html)
- `WHATSAPP`: your number with country code, digits only (e.g. `9613123456`). While it is empty, the "Book on WhatsApp" buttons open your Instagram messages.
- `PRICES1` / `PRICES2`: names, prices and details in English and Arabic. Restaurant prices say "Ask" until you set them.

## Your photos
"Our work" shows your photos from the `photos` folder. To add one: put a .webp or .jpg in `photos/` and add a line to `PHOTOS` in the script (file name, "food" or "ads", English caption, Arabic caption).

## Putting it online
Any static host works (Netlify, Vercel, GitHub Pages, Cloudflare Pages): upload this folder. A domain such as gaviottastudios.com can be connected there.

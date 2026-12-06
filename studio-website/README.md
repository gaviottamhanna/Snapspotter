# Gaviotta Studios website

One page: `index.html`, in English and Arabic (button top right). Studio in Rashaya al Wadi, Bekaa. No prices on purpose.

Sections: Studio portraits, Kids and birthdays, Family, Restaurant food (food photos + restaurant ads), Contact.

## Things to edit (top of the `<script>` at the bottom of index.html)
- `WHATSAPP`: your number with country code, digits only (e.g. `9618123456`). While it is empty, the booking buttons open your Instagram messages.
- `GALLERY`: which photos show in each section, with an English and Arabic description.

## Adding a photo
1. Put the big version in `photos/` (about 1400px, .webp) and a small one with the same name in `photos/thumbs/` (about 640px).
2. Add a line to the right section in `GALLERY`, and its size to `SIZES`.

## Putting it online
Any static host works (Netlify, Vercel, GitHub Pages, Cloudflare Pages): upload this folder. A domain such as gaviottastudios.com can be connected there.

# Gaviotta Studios website: design direction

The owner's request is in PLAN.md, "design direction for the full studio website" (6 Dec 2026).
This brief turns that request into a plan for building the site. The current one-page site in `studio-website/` already does much of this and is the starting point.

Rules from earlier requests that still apply:
- No prices anywhere.
- Location: Rashaya al Wadi, Bekaa.
- The site is in English and Arabic (right to left).
- WhatsApp +961 79 069 485 is the main way to book.
- Only the owner's own photos are used.

---

## 1. Design direction

### The idea
The site works like the studio's own **contact sheet and camera**. The photos are always the biggest thing on screen. Around them is a quiet frame: white paper for portraits and a dark room for commercial work. The red from the logo is the accent.

The camera details already on the site carry that idea:
- viewfinder corners
- a film strip
- a different camera icon for each kind of shoot

Use them as small touches, never as decoration over the photos.

### Two sides, one studio
| | Portraits (newborn, kids, family, couples, graduation) | Commercial (restaurants, brands) |
|---|---|---|
| Background | White `#ffffff`, a warm blush tint `#f7efec` for alternate sections | Deep charcoal `#151311`, panels `#1f1b19` |
| Text | Charcoal `#2b2724`, secondary `#6a645d` | Off-white `#f2eeea`, secondary `#bdb5ad` |
| Accent | Logo red `#813831` (buttons, links, active tabs) | Light coral `#e3a097` for text on dark, logo red for buttons |
| Feeling | Soft, warm, unhurried | Sharp, confident, results-first |

These colours are vibrant but kept under control:
- One strong colour: the logo red.
- One support colour per side: blush for portraits, charcoal for commercial.
- Everything else is neutral, so the photos supply the colour.
- Never put red behind a photo.
- Never use more than one accent colour on a screen.

### Type
- **Titles:** Fraunces (serif, 500 weight), 40 to 64px on desktop, 30 to 40px on phones.
- **Text:** Instrument Sans, 17px with a line-height of 1.65, at most about 65 characters per line.
- **Arabic:** Cairo for everything, 700 weight for titles.
- **Sizes:** only four:
  - page title
  - section title
  - body text
  - small text (captions and labels, 14px)
- Write labels in normal sentence case, not all capitals.

### Space
- **Page edges:** 5% of the screen width, never less than 16px.
- **Content width:** at most 1240px.
- **Gap between sections:** 96 to 128px on desktop, 56 to 72px on phones.
- **Gallery gap:** 12px.
- **Photos:** use the photo's own shape. Never stretch a photo, and only crop the wide banner at the top of a page.

### Motion (read this first)
The owner asked for "smooth transitions". In an earlier round the owner wrote "I didn't like transition", and the hover zoom and smooth scrolling were removed. So the plan is a small set of calm movements, nothing that slides or bounces. **Show the owner one page with this motion before building it everywhere.**

| Where | What | Timing |
|---|---|---|
| Photos loading | Fade in from 0 to full when the photo is ready (no sliding, no scaling) | 300ms, ease-out |
| Changing pages | The whole page fades out and in (View Transitions, or the builder's page transition) | 200 to 250ms |
| Gallery category tabs | The grid fades out and in | 200ms |
| Full-screen photo viewer | Photos fade from one to the next, with swipe on phones | 200ms |
| Homepage top | The camera film, with a pause button | Already built |
| Buttons | Colour change only | 150ms |

Never use:
- parallax
- zoom on hover
- scroll-jacking
- text sliding in
- sections that stay hidden until you scroll to them
- autoplaying sound

Turn all motion off when the visitor's phone or computer is set to reduce motion.

---

## 2. Site map and navigation

```
Home
├── Portraits            (overview of the 5 sessions)
│   ├── Newborn
│   ├── Kids
│   ├── Family
│   ├── Couples
│   └── Graduation
├── Commercial           (overview)
│   ├── Restaurants
│   └── Brands
├── Gallery              (filter by category, each category has its own link)
├── About
└── Contact / Book
```

**Top bar (desktop):** Logo · Portraits ▾ · Commercial ▾ · Gallery · About · Contact · [Book on WhatsApp] · العربية

**Top bar (phone):** Logo · [Book] · menu button. The menu opens as a full-screen list with Portraits and Commercial as two clear groups.

The "Book" button changes depending on the side the visitor is on:
- Portrait pages: "Book a session". It opens WhatsApp with a message ready, for example "Hello, I'd like to book a newborn session."
- Commercial pages: "Request a quote". It goes to the contact form with "Business" already chosen.

**Footer (every page):**
- logo
- short line about the studio
- Portraits and Commercial links
- WhatsApp, phone, Instagram
- Rashaya al Wadi with a map link
- language switch

---

## 3. Page by page

### Home
Its job is to show the studio's full range in the first screen, then send visitors to one of the two sides.

1. **Top section, full width:**
   - Left: the title, one line about the studio, and two buttons: "Portraits" and "Restaurants & brands".
   - Right: the camera film. It will use the real camera video once the owner sends it.
   - On phones the order is: title, film, buttons.
2. **Two doors:**
   - Two large panels side by side, each with a strong photo filling it.
   - Portraits: white panel, family photo. Commercial: dark panel, food photo.
   - Each panel has a one-line promise and a link.
   - This is the main choice on the page.
3. **The range:** the film strip, with one photo for each of the 7 categories. Each frame links to its page.
4. **Selected work:**
   - 6 to 9 of the best photos in a calm grid, mixed across both sides.
   - Ends with a "See the full gallery" link.
5. **About teaser:** a photo of the owner at work, two sentences, and a "Meet the studio" link.
6. **Kind words** (only with real reviews, with the client's permission and first name; leave this section out until there are some).
7. **Booking band:** red background, "Book your session" plus WhatsApp, and "Working on a menu or campaign?" plus "Request a quote".

### Portraits (overview)
1. A banner with one wide family or couple photo and the title.
2. One short paragraph about how portrait sessions work at the studio.
3. **Five session cards in this order:** Newborn, Kids, Family, Couples, Graduation.
   - Each card has a tall photo, the name, one line and "See sessions".
   - Desktop: 3 cards then 2. Phones: one column.
4. **"How it works" in three steps:**
   1. Message us
   2. We plan it together (outfits, props, theme)
   3. Your photos are ready
5. Booking band.

### Each session page (Newborn, Kids, Family, Couples, Graduation)
All five pages share one layout, so they feel consistent:

1. **Banner:** a wide photo, the session name, one warm line and a "Book a … session" button.
2. **About this session:** 2 short paragraphs beside a tall photo.
3. **What to expect:** 3 or 4 points (for example, how the session runs and what we take care of).
4. **What to bring or wear:** a short list. Children need different advice from couples or graduates.
5. **Gallery:**
   - 9 to 15 photos from that category, in a masonry grid with captions.
   - Each photo opens in the full-screen viewer.
6. **Questions:**
   - 3 or 4 questions, each opening on tap.
   - For example: "How long does it take?", "Can grandparents join?", "When do we get the photos?" The owner must supply the answers.
7. **Booking band**, with the WhatsApp message already set to this session.

What each page should focus on:
- **Newborn:** calm, safety and patience. A soft, warm feel and the most white space of any page.
- **Kids:** play and themes (racing birthday, cherry shoot, birthdays). Bring the cake.
- **Family:** everyone in one frame, three generations, outdoors in Rashaya in autumn.
- **Couples:** engagement in the studio or a garden at golden hour, and silhouettes.
- **Graduation:** gown, cap, sash with your name, confetti and flowers. Celebrating friends together.

### Commercial (overview)
It uses the dark background. It should read like a pitch to a business: results first, then proof, then process.

1. **Banner:**
   - A dark, full-width food photo.
   - Title: "Photography that sells your food."
   - Buttons: "Request a quote" and "See restaurant work".
2. **What we make:** 4 tiles, each with an example photo:
   - menu and delivery-app photos
   - social media content
   - ready-to-post ads with your logo
   - product and brand photos
3. **Why it matters:**
   - 3 short points, for example: "Clear dish photos help customers choose", "One shoot gives you weeks of posts" and "Your ads look like your brand".
   - Write them as general points. Do not invent figures or results.
4. **Case study:**
   - Haramoun Snack, the food photos and ads already on the site.
   - Show the brief, the result and where the photos were used.
   - Only with the restaurant's written permission.
5. **Process:** the 4 steps already on the site (Send your menu → We plan the shoot → Shoot day → Photos and ads).
6. **What you get:**
   - edited photos in web and print sizes
   - sizes ready for Instagram, stories and delivery apps
   - permission to use the photos in your marketing (the owner needs to set the exact terms)
7. **Quote band:** "Tell us about your menu or product" and the form.

### Restaurants
The same layout as the overview, but only food: the dish gallery, the ads gallery (the two tabs already on the site) and questions such as "Do you shoot at our restaurant?" and "How many dishes in one day?".

### Brands
- Products, shops, people at work.
- **There are no brand photos yet.** Until the owner has brand work to show, merge this page into Commercial with the line "Brands and products: ask us" rather than showing an empty page or photos from somewhere else.

### Gallery
1. Title and the category tabs:
   - All
   - Newborn & babies
   - Kids
   - Family
   - Couples
   - Graduation
   - Studio & fashion
   - Food
   - Restaurant ads
2. Each tab has its own link (for example `/gallery#couples`), so the owner can share one category on WhatsApp or Instagram.
3. **Grid and viewer:**
   - The masonry grid with captions shows the small versions of the photos and loads more as you scroll.
   - The full-screen viewer shows the large version, with arrows, swipe and the caption plus "3 / 12".
4. Under the grid, a link back to that session's page ("Book a couples session").

### About
1. A portrait of the owner (or the owner with the camera), the owner's name and role.
2. **The story:** why the studio exists, why Rashaya, and how the owner works with children and families.
   - **The owner must write or confirm this. Do not invent years, numbers or awards.**
3. **The studio:** 3 or 4 photos of the space (backdrops, props, light).
4. **Where:** Rashaya al Wadi, Bekaa, a map link, and "We also come to you".
5. Booking band.

### Contact / Book
1. **WhatsApp first:** a big "Book on WhatsApp" button and the phone number. Most people in Lebanon will use this.
2. **Inquiry form:** a first question changes the fields shown below it.

**"What are you looking for?"** Portrait session / Business or restaurant

| Portrait session | Business |
|---|---|
| Your name | Business name |
| WhatsApp number | Your name and role |
| Session type (Newborn, Kids, Family, Couples, Graduation) | WhatsApp number and email |
| Preferred date | What you need (Menu photos, Social content, Ads, Products), more than one allowed |
| How many people, or the baby's age | About how many dishes or products |
| Message | Timeline, and where the photos will be used |
| | Message |

3. After sending: "Thank you! We'll reply on WhatsApp the same day." The owner must confirm this promise.
4. Map, address line, Instagram.

Ask only for what is needed. Do not ask for children's names or birth dates.

---

## 4. Copy approach

### One voice, two tones
- **Shared voice:** warm, confident, plain. Short sentences. "We" for the studio, "you" for the client. No slogans, no exclamation marks in titles, no prices.

| | Portraits | Commercial |
|---|---|---|
| Speaks to | Parents, couples, graduates | Restaurant owners, marketing managers |
| Tone | Reassuring, personal, gentle | Clear, practical, results-first |
| Talks about | Feelings, memories, comfort, patience | Orders, menus, social media, brand look, deadlines, deliverables |
| Words to use | together, gentle, real smiles, keep, frame, celebrate | menu, campaign, ready to post, on brand, deliverables, turnaround |
| Words to avoid | "cheap", "fast", technical camera terms | "cute", "magical", gushing |

### Sample copy (English; each line also needs Arabic)

**Home title:** Portraits, families and food, photographed with care.
**Home line:** A photo studio in Rashaya al Wadi. Come to the studio, or we come to you.
**Door 1 (Portraits):** For the moments you want to keep. Newborns, kids, families, couples and graduates.
**Door 2 (Commercial):** For restaurants and brands that want to be chosen. Food, menus, ads and products.

**Newborn:**
- Title: The first days, kept forever.
- Text: We work slowly and gently, at your baby's pace, with breaks for feeding and cuddles whenever they're needed. You stay close the whole time.
- The owner must confirm how newborn sessions really run before this goes live.

**Kids:**
- Title: Little ones, big smiles.
- Text: We play first and shoot second. Bring the cake, the balloons and the favourite teddy, and we'll catch the real laughs.

**Family:**
- Title: Everyone together, in one frame.
- Text: Parents, children, grandparents. In the studio, or outdoors under the autumn trees of Rashaya. Photos you'll frame and keep.

**Couples:**
- Title: The two of you, at your best.
- Text: Engagement and couple photos that feel like you: soft and natural in a garden, or dramatic in silhouette in the studio. We guide every pose, so you never feel awkward.

**Graduation:**
- Title: You made it. Let's celebrate.
- Text: Gown, cap and the sash with your name, flowers and a shower of confetti. Come alone or bring your friends.

**Commercial:**
- Title: Photography that sells your food.
- Text: Your dishes deserve to look as good as they taste. We photograph your menu at your restaurant and deliver photos and ready-to-post ads for menus, delivery apps and Instagram.

**Brands (one line until there's work to show):** Products, shops and teams, photographed to match your brand. Ask us about your project.

**Buttons:**
- Portrait side: "Book a session", "Book on WhatsApp", "See the gallery".
- Commercial side: "Request a quote", "See restaurant work".
- Do not use "Submit" or "Click here".

### Rules for writing copy
- Every new line needs both English and Arabic. Use the same Lebanese Arabic style as the current site.
- Do not invent years of experience, client numbers, awards, reviews or results.
- Photo captions describe the photo in a few words ("Twins in berets"). Do not give clients' names.

---

## 5. Website builder or custom code

Two ways to go. Pick one and stay with it.

### Option A: the custom site we already have, extended (recommended for now)
- **What we have:**
  - English and Arabic, right to left
  - gallery with captions
  - full-screen viewer
  - WhatsApp links
  - camera film
  - logo
  - 94 photos
- **To add:**
  - turn sections into separate pages
  - add the page-change fades and photo fade-in
  - add the inquiry form
  - add the About page
- **Hosting:** free on Netlify or Cloudflare Pages. The owner pays only for a domain.
- **Downside:** the owner needs help (me) to add photos or change text.

### Option B: a website builder (if the owner wants to edit everything without help)
- **Choose one that handles Arabic right to left properly.** Wix is known for good Arabic support. With Webflow, Framer or Squarespace, check right-to-left support on a test page before paying.
- **There's a monthly fee.**
- **The builder handles well:**
  - pages
  - menus
  - galleries with categories
  - forms that email you
  - page transitions
  - search engines (SEO)
  - hosting
  - editing on a phone

### What goes where

| Part | Website builder | Custom code |
|---|---|---|
| Pages, menu, footer | ✅ builder | |
| Colours, fonts, spacing | ✅ builder's theme settings | |
| Galleries by category | ✅ builder's gallery or CMS collection | |
| Full-screen viewer with captions and swipe | ✅ builder's lightbox | |
| Inquiry form with portrait/business fields | ✅ builder's form (conditional fields), sent to the owner's email | |
| Page-change fade, photo fade-in | ✅ builder's transitions (keep to the timings above) | |
| Text in English and Arabic | ✅ builder's multilingual feature, if it supports right to left | Custom code if it doesn't |
| WhatsApp button with a ready message per session | Builder link with `https://wa.me/96179069485?text=...` | |
| Camera film on the homepage (or the owner's real camera video) | A plain video works in the builder | ✅ The current animated film is a small custom code block to paste in |
| Film strip with frame numbers, viewfinder corners | | ✅ Small custom code block (HTML and CSS) |
| Turning all motion off for people who ask for less motion | Check the builder does this | ✅ CSS rule |
| Google Business Profile, Instagram link | Outside the site | |

**Rule for custom code:** never put passwords or keys in the page. A form service or email account is set up in the builder's own settings, or in a service such as Formspree or Netlify Forms. Only the form's public address goes in the page.

---

## 6. Before building: what the owner needs to give

1. **Motion:** OK to try the calm fades described in section 1? (Earlier the owner said "I didn't like transition".)
2. **About page:** owner's name, a photo of the owner, the studio's story, and photos of the studio space.
3. **Session details:** how each session runs, roughly how long it takes, what to bring, and when photos are ready. No prices.
4. **Commercial:** written permission from Haramoun Snack to show their work as a case study, and any brand or product work.
5. **Reviews:** real client reviews, with permission, if the owner wants a "Kind words" section.
6. **Permissions:** confirmation that the families, couples and graduates in the photos agreed, especially parents for children's photos.
7. **Real camera:** a short video or 2 or 3 photos of the owner's camera, for the homepage.
8. **Choice:** keep the custom site (Option A) or move to a builder (Option B), plus the domain name.

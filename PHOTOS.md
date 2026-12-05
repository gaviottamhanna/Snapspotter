# Adding your own photos (for the owner)

There are two ways to add your photos. Both resize them, remove location data from the files, and
put your name on them as the credit.

## A. From your phone (one by one)

1. Open SnapSpotter → **Account** → **My photographer page** (or **My studio page**) → **Manage photos**.
2. **Profile photo**: tap **Add** next to your initials and pick a photo.
3. **Upload photos**: pick several photos at once.
4. Under each photo:
   - ★ makes it the **cover** (shown first),
   - ‹ › moves it earlier or later,
   - 👁 shows or hides it on your page,
   - 🗑 deletes it.
5. On the Basic plan, 5 photos are shown; the rest stay saved as drafts until you start the free trial.

## B. Many at once from your computer

1. In the project folder, create a folder called `photos` (it is never uploaded to GitHub).
2. Inside it, make one folder per page or place:

   ```
   photos/
     gaviotta/                 ← your photographer page "Gaviotta"
       avatar.jpg              ← profile photo
       cover.jpg               ← first photo of the gallery
       01.jpg  02.jpg  03.jpg  ← the rest, in this order
     gaviotta-studios/         ← your studio page "Gaviotta Studios"
       cover.jpg
       01.jpg  02.jpg
     places/
       rashaya/                ← the place "Rashaya: Citadel of Independence"
         01.jpg  02.jpg
       qadisha-valley/
         01.jpg
   ```

   - Folder names are the page or place name in small letters, with `-` instead of spaces
     (`Gaviotta Studios` → `gaviotta-studios`, `Deir el Qamar` → `deir-el-qamar`).
     For places, the first word of the name usually works too (`rashaya`, `byblos`).
   - If a name matches more than one place, the script tells you; then use the place's id
     instead (for example `v-qadisha`; ids are in `src/data/mock.ts` or the admin screen).
   - Photos can be `.jpg`, `.png`, `.webp` or `.heic`. Any size: they are resized to 1600 pixels.
3. Your page must already exist in the app (sign up and create it once from your phone).
4. Make sure `.env` has `EXPO_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (SETUP_KEYS.md).
5. Open a terminal in the project folder and run, first as a test:

   ```
   npm run import:my-photos -- --dry-run
   ```

   It lists which photo goes where, without uploading anything. If it looks right:

   ```
   npm run import:my-photos
   ```

6. The credit under place photos will read "Photo: Gaviotta · © Gaviotta, all rights reserved".
   To use another name: `npm run import:my-photos -- --author "Your Name"`.

You can run it again after adding more photos: photos already uploaded are skipped.
Photos from another folder: `npm run import:my-photos -- --dir ~/Desktop/my-photos`.

Only use photos you took yourself or have written permission to use.

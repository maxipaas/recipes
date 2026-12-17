<p align="center">
  <img src="public/pwa-512x512.png" width="112" alt="App icon" style="border-radius: 24px">
</p>

<h1 align="center">Rezeptbuch</h1>

<p align="center">
  A shared recipe book and shopping list for two. Flip through your recipes like a book, read new ones in from screenshots, and shop from one list that merges everything.
</p>

<p align="center">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-FF7A45">
  <img alt="React" src="https://img.shields.io/badge/React%2019-TypeScript-3178c6?logo=react&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-PWA-646cff?logo=vite&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS%20%2B%20Realtime-3ecf8e?logo=supabase&logoColor=white">
  <img alt="Claude API" src="https://img.shields.io/badge/Claude%20API-Haiku%205.5-d97757">
  <img alt="Tests" src="https://img.shields.io/badge/tests-Vitest-6e9f18?logo=vitest&logoColor=white">
</p>

<p align="center">
  <img src="docs/screenshots/01-rezeptbuch.png" width="250" alt="Recipe book to flip through">
  &nbsp;
  <img src="docs/screenshots/03-rezept.png" width="250" alt="Recipe with times, oven settings and servings">
  &nbsp;
  <img src="docs/screenshots/05-einkaufsliste.png" width="250" alt="Shared shopping list sorted by aisle">
</p>

## The idea

My girlfriend and I save most of our recipes from TikTok and Instagram. They ended up scattered across saved videos, screenshots and notes, and the shopping list lived in yet another app. When we wanted to cook something, we first had to find the video again, pause it at the right moment and type the ingredients into a list.

So I built one app for the whole path from "that looks good" to "it's in the shopping bag":

- **One recipe book for both of us.** Everything is shared within a household, favourites included.
- **Adding a recipe takes seconds.** Screenshot the caption, let the app read it, check it, done.
- **The shopping list does the maths.** Add two recipes that both need onions, and the list shows one line with the total.
- **It works in the supermarket.** Ticking items off works offline and syncs once the phone has signal again.

> The UI is in German, because that's what we use day to day. Code and this README are in English.

## Features

- 📖 **Recipe book to flip through**: one big card per recipe, swipe to turn the page, a random pick for when you can't decide. Tap the page dots to zoom out into a gallery with three recipes per row.
- 🔎 **Search and filters**: by title or ingredient, by category or favourites. An empty search offers to create the recipe right away.
- 🍽️ **Recipe page for cooking**: prep, cook and rest times, oven temperature, mode and rack, and large step text you can read from half a metre away. The screen stays on while a recipe is open.
- ➗ **Servings that scale**: change the servings and every amount is recalculated, with sensible units (`1¼ TL`, `1,25 kg`).
- 📸 **Read recipes from screenshots or text**: up to six screenshots or any pasted text. Claude turns them into title, servings, ingredients, steps, times and oven settings. English recipes are translated, cups and °F are converted. Nothing is guessed: "simmer for 5 minutes" in a step does not become the cooking time.
- 🔗 **Source links**: keep the TikTok or Instagram link with the recipe and jump back to the video while cooking. A recipe can also be just a name and a link, to be filled in later.
- ✍️ **Manual entry**: everything except the name is optional. Paste a whole ingredient list and it is split into amount, unit, name and note, without any AI.
- ✂️ **Photos with cropping**: pick a photo, then pan and pinch it into the book's 2:3 format.
- 🛒 **Shared shopping list**:
  - add a recipe with the current servings; add it again and the servings add up
  - the same ingredient from several recipes becomes one line, singular and plural included (*Zwiebel* and *Zwiebeln*)
  - spices and pasta water from recipes stay off the list, and items without an amount get a sensible unit (milk in litres, flour in grams)
  - remove a recipe and only its share disappears
  - sorted by supermarket aisle, with ticked items collapsed at the bottom
  - each line shows where it comes from ("aus Shakshuka", "von Lea hinzugefügt")
  - swipe to delete, undo after ticking, extra lists for things like the drugstore
- ⚡ **Live sync** between both phones via Supabase Realtime
- 📶 **Offline**: recipes, photos and the shopping list are kept on the device, and ticking items off works without signal.
- 👥 **Household with invite link**: sign in with a 6-digit email code, invite the other person, and everything is shared.

## Screenshots

| Recipe book | Recipe | Steps |
|:---:|:---:|:---:|
| <img src="docs/screenshots/01-rezeptbuch.png" width="230"> | <img src="docs/screenshots/03-rezept.png" width="230"> | <img src="docs/screenshots/04-zubereitung.png" width="230"> |
| **Shopping list** | **Reading a recipe** | |
| <img src="docs/screenshots/05-einkaufsliste.png" width="230"> | <img src="docs/screenshots/06-einlesen.png" width="230"> | |

<sub>Screenshots use sample data; the casserole is a recipe from our own book, its photo is a still from the linked recipe video. `npm run screenshots` recreates them.</sub>

## How reading a recipe works

1. The phone shrinks the screenshots and sends them, together with any pasted text, to a Supabase Edge Function.
2. The function checks the sign-in and a daily limit per person, then calls **Claude Haiku 5.5** with a strict JSON schema (structured output).
3. The prompt keeps the model honest: copy what is there, translate it into German, convert units, and leave a field empty rather than guess. Likes, comments and usernames on social-media screenshots are ignored.
4. The app shows a preview. "Prüfen und übernehmen" opens the normal recipe form, already filled in, where you add a photo, link and categories before saving.

The Claude API key exists only as a secret of the Edge Function. It is never in the app, the repo or the browser.

**Why screenshots and not links?** Reading the caption from a TikTok or Instagram link would mean fetching their pages from a server. Their terms don't allow that, and it breaks whenever they change something. So the app never fetches those sites: a link is only stored as the recipe's source, and the content comes from what you can see on your own screen.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | React 19, TypeScript, React Router | A handful of screens with shared state for recipes, lists and household |
| Build & PWA | Vite, `vite-plugin-pwa` (Workbox) | Installable app with an offline shell that updates itself on the next start |
| Auth | Supabase Auth with a 6-digit email code | On iOS a magic link would open in Safari instead of the installed app |
| Data | Supabase Postgres with Row Level Security | Every table is scoped to the household, so members only ever see their own data |
| Logic in the database | Postgres functions (RPC) | Saving a recipe or adding one to the list runs in one transaction, so two phones can't produce half a recipe or a wrong total |
| Sync | Supabase Realtime | Changes on one phone appear on the other within a second |
| Photos | Supabase Storage (private bucket, signed URLs) | Only the household can load its photos. They are cached for offline use |
| AI | Claude Haiku 5.5 in an Edge Function (Deno) | Fast and cheap enough for a private app, at a fraction of a cent per recipe |
| Tests | Vitest | Units, amounts, list merging, ingredient parsing and link handling |
| Screenshots | Puppeteer + local Chrome | Runs the app against mocked Supabase responses with sample data |

### Design decisions

- **PWA instead of a native app.** No App Store, no developer account, and an update reaches both phones on the next start. The one thing a PWA can't do on iOS is appear in the share sheet, so copying a link and taking screenshots is the main way in.
- **One merged line per ingredient.** Amounts are stored per contribution (which recipe, or who added it by hand) and summed for display. Removing a recipe removes exactly its share, and the list can always explain where an amount comes from.
- **Offline first where it matters.** Recipes and the list load from the device first and refresh in the background. Ticks made offline are queued and sent later. Editing recipes needs a connection, and the app says so.
- **Nothing is guessed.** Missing times or oven settings stay empty instead of being invented by the model.
- **Deliberately small.** Features that would make the app more complicated, like meal plans or calorie counting, were left out in favour of making the core flows feel good.

## Project structure

```
src/
  pages/                     Screens: book, recipe, form, shopping list, lists, reading, household, login
  components/                Tab bar, sheets, swipe rows, image cropper, toasts, icons
  lib/
    auth.tsx                 Sign-in, household and offline start
    recipes.tsx              Recipe data, photos and offline cache
    shopping.tsx             Shopping lists, realtime and offline ticks
    shopping-logic.ts        Aisles, merging, singular/plural (pure, tested)
    units.ts                 Amounts, units and scaling (pure, tested)
    ingredient-list.ts       Pasted ingredient lists (pure, tested)
    extract.ts               Calls the Edge Function that reads recipes
  styles/                    Design tokens and global styles
supabase/
  migrations/                Tables, RLS policies and database functions
  functions/extract-recipe/  Edge Function that calls Claude
scripts/                     Screenshot script and its sample data
docs/demo-photos/            Photo used by the sample data
docs/screenshots/            Images used in this README
```

## Run it locally

```bash
npm install
cp .env.example .env   # Supabase URL and publishable (anon) key
npm run dev
npm test
```

### Supabase setup

1. Create a Supabase project and run the files in `supabase/migrations/` in order in the **SQL Editor**, each as its own query.
2. **Authentication → Emails:** set up custom SMTP (the built-in sender ignores custom templates) and put `{{ .Token }}` into the *Magic Link or OTP* template.
3. **Authentication → Sign In / Providers → Email:** turn off *Confirm email*. Typing the code already proves the address.
4. **Authentication → URL Configuration:** set the Site URL to the app's address.
5. **Settings → API:** copy the URL and the publishable (anon) key into `.env`.
6. **Reading recipes:** create an API key on platform.claude.com and store it under **Edge Functions → Secrets** as `ANTHROPIC_API_KEY`. Then create the function `extract-recipe` from `supabase/functions/extract-recipe/index.ts` and turn off *Verify JWT with legacy secret*, because the function checks the sign-in itself.

Then open the deployed app in Safari on the iPhone → Share → **Add to Home Screen**.

### Other scripts

```bash
npm run screenshots   # recreate the README screenshots (needs Google Chrome)
npm run icons         # regenerate the app icons from public/logo.svg
```

# BoucheDoku on itch.io (HTML5)

Status: package built and tested locally. **Not uploaded.** The GitHub Pages site is unchanged and stays the main home.

## Build

There is no compile step: the game is static files. One command packages them:

```
node tools/build-itch.cjs
```

**What it produces:** `dist/BoucheDoku-Itch.zip`, about 370 KB with 40 files. `index.html` sits at the zip root and every path is relative.

**What's in it:**
- `index.html`, `privacy.html`, `auth-callback.html`;
- `leaderboard-config.js` (the public URL and publishable key only);
- the four puzzle data files;
- `assets/` and the vendored Supabase client.

**Never in it:** tests, tools, SQL, docs, git files, `node_modules` or env files.

**Checks the build runs:** the build fails if any referenced file is missing, if any path is absolute, or if anything looks like a secret key or a service-role token.

## What changed in the game for itch.io

itch.io shows HTML games inside an iframe on its own domain (`*.itch.zone`). Google refuses to show its sign-in page inside a frame, so the usual full-page redirect can't work there. Since a signed-in account is required to play when the leaderboard is on, the game would otherwise be unplayable on itch.

**The fix, active only when the game is framed:**
1. Sign in opens in a **popup**.
2. Google sends the popup back to `auth-callback.html` on the same site.
3. That page hands the one-time code to the game window and closes.
4. The game finishes sign-in with the code and the verifier it stored itself (the standard PKCE flow).

**Not framed (GitHub Pages):** the old full-page redirect, exactly as before. A test checks this.

**If popups are blocked:** the game says so and offers **Open in a new tab**, where normal sign-in works.

## Needs your approval: one Supabase setting

Supabase only redirects to addresses on its allow list.

1. **Supabase dashboard → Authentication → URL Configuration → Redirect URLs:** add `https://html-classic.itch.zone/**`
   - That's the host itch.io currently serves HTML games from. Confirm it after uploading the draft: open the game, then the frame's own address.
   - If the host is different, add that host with `/**` instead.
2. **Leave the Site URL** as the GitHub Pages address.
3. **No Google Cloud change is needed:** Google's redirect still goes to Supabase's own callback address.

Without step 1, sign-in from itch.io won't finish. Supabase sends the popup to the Site URL instead of the callback page, and the game then shows "The sign-in window closed before sign-in finished" with the new-tab option.

## Limitations to know about

**Separate saves**
- **What's separate:** progress saved in the browser on itch.io is separate from the GitHub Pages site (different domain).
- **What carries over:** signing in on itch.io pulls the account's verified level and hints from the server, so faces and backdrops unlock to match.
- **What stays per site:** settings, the equipped face, and the Northern Lights streak.

**Safari and iPhone**
- Saves inside a third-party frame can be wiped after a week without visits (Safari's tracking protection).
- Signed-in players get their level back from the server; signed-out local progress there can be lost.

**Popups**
- Some in-app browsers block popups. The new-tab option covers that case.

**Leaderboard reads**
- These go straight to Supabase from the itch.io domain. Supabase's API normally allows any origin, but I couldn't confirm it against production from here.

**Not verified until the itch.io draft**
- the exact frame host;
- the popup flow inside itch's real frame;
- Google sign-in itself;
- the Safari behaviour above.

## Checklist: itch.io draft

1. itch.io → **Upload new project**.
2. **Kind of project: HTML**. Set the title, URL and short description. **Visibility: Draft**.
3. **Upload** `BoucheDoku-Itch.zip`, then tick **This file will be played in the browser**.
4. **Embed options:**
   - viewport about 1024 × 768;
   - tick **Mobile friendly** (any orientation);
   - **Fullscreen button** on;
   - **Enable scrollbars** on (the welcome page scrolls).
5. **Save**, then open **View page**.
   - Check that the game loads and you can play a level as a new player.
   - Open the frame's address and note its host.
6. **After you approve the Supabase step above:** sign in on the draft page.
   - Check that the popup appears and closes, your level syncs, and the leaderboard shows you.
   - Try it on your phone too.
7. **Publish:** only once you're happy. Set Visibility to **Public**.

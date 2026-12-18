# Turning on the shared leaderboard

The code is done and tested against a local copy of the database. These steps need your accounts. They take about 20–30 minutes. Until step 6 the live site stays in local-preview mode, so you can do this at your own pace.

Menu names in Supabase and Google Cloud change now and then. If a label below doesn't match, look for the closest one.

## 1. Create the Supabase project

1. Sign up at supabase.com (the free plan is enough) and create a project. Pick any name and a region near your players. Save the database password somewhere; you won't need it for this.
2. Wait for it to finish setting up.

Free projects can pause after a stretch with no activity. If the board ever shows "Can't reach the leaderboard", check the dashboard and restore it.

## 2. Load the database

In the project, open **SQL Editor** → **New query**:

1. Paste all of `supabase/schema.sql` and click **Run**.
2. Paste all of `supabase/campaign-seed.sql` and click **Run**.
3. Paste all of `supabase/mixed-campaign.sql` and click **Run**. This adds the mixed-size campaign, its separate leaderboard, and one-hint-per-board tracking. It doesn't change anything the earlier two files set up.

4. Paste all of `supabase/expansion-600.sql` and click **Run**. This adds Levels 101–600 and raises the level cap to 600. It doesn't change anyone's progress or score.

5. Paste all of `supabase/nickname-required.sql` and click **Run**. Accounts still called "New player" stay off the leaderboard until they pick a nickname, and "New player" can't be chosen as one. Nobody's progress changes: those players reappear with their levels as soon as they name themselves.

6. Paste all of `supabase/expansion-1000.sql` and click **Run**. This adds Levels 601–1000 and raises every level cap to 1000. It first checks that the server's Levels 101–600 match the game exactly, and it never touches players, progress, hints or nicknames. (On a project that's already live, follow `docs/expansion-1000.md`, which includes a backup and checks.)

All six are safe to run again, except that `expansion-600.sql` refuses to run once step 6 is done (by design). To check it worked, run `select count(*) from bd_private.campaign;` (should say 1000) and `select count(*) from bd_private.campaign_order;` (should also say 1000). Steps 3, 4 and 6 stop and change nothing if their data doesn't line up with the boards already there.

**Order matters on an existing project:** run steps 3 and 4 before the page that uses them goes live. Without step 4, players can't save past Level 100. The new page calls functions that only exist after step 3.

## 3. Create the Google sign-in client

In Google Cloud Console (console.cloud.google.com):

1. Create a project (for example "BoucheDoku").
2. **APIs & Services → OAuth consent screen**: choose External, app name "BoucheDoku", your email as the support contact. Don't add any extra scopes. Publish the app (otherwise only test users you list can sign in).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**:
   - Authorized JavaScript origins: `https://chubby-jedi.github.io`
   - Authorized redirect URIs: `https://<your-project-ref>.supabase.co/auth/v1/callback` (Supabase shows this exact URL on its Google provider page, step 4)
4. Copy the **Client ID** and **Client secret**.

## 4. Turn on Google in Supabase

**Authentication → Sign In / Providers**:

1. **Google**: enable it and paste the client ID and secret.
2. **Email**: turn it **off**, so the only way in is Google.
3. **Anonymous sign-ins**: leave **off**. (The database rejects anonymous users anyway.)

## 5. Allow the site's URL

**Authentication → URL Configuration**:

- Site URL: `https://chubby-jedi.github.io/Tigerdoku/`
- Redirect URLs: add `https://chubby-jedi.github.io/Tigerdoku/`

If you use a custom domain for GitHub Pages, use that domain instead, in steps 3 and 5.

## 6. Point the site at it

**Project Settings → API** (or **API Keys**): copy the **Project URL** and the **anon / publishable** key. Never copy the service_role or secret key: that one bypasses every check.

Put them in `leaderboard-config.js`:

```js
window.BOUCHEDOKU_CONFIG = {
  supabaseUrl: "https://<your-project-ref>.supabase.co",
  supabaseAnonKey: "<anon or publishable key>"
};
```

Both values are public by design. The anon key can only call the leaderboard functions, and those check everything. Commit and push the file (or paste the two values to Claude to do it), and once it's on `main` the site switches from local preview to the shared board.

## 7. Check it

Sign in with two different Google accounts (a phone and a laptop works) and confirm:

- both see the same table;
- solving a level moves your row up;
- giving both accounts the same nickname shows two separate rows;
- signing in on a new device brings your progress with it.

## What gets stored

| Where | What | Who sees it |
| --- | --- | --- |
| `bd_private.players` | account ID, nickname, last completed level in the original order | rank, nickname and level are public; the account ID isn't |
| `bd_private.progress` | account ID, campaign, last completed level in it (mixed sizes) | rank, nickname and level are public |
| `bd_private.hints` | account ID, board number, the tile the hint showed | nobody; only used to keep one hint per board |
| Supabase Auth (built in) | the Google account's email and sign-in record | only you, in the dashboard |

If a player asks to be fully deleted: they can remove their rows (both campaigns and hints) with **Remove me from the leaderboard**. To delete the sign-in record too, go to **Authentication → Users** and delete that user.

## Re-running the tests

These use a local Postgres, not your Supabase project:

```bash
node tools/check-campaign.cjs
```

```bash
psql -d <local test db> -f supabase/tests/local-shim.sql -f supabase/schema.sql -f supabase/campaign-seed.sql -f supabase/mixed-campaign.sql -f supabase/expansion-600.sql -f supabase/nickname-required.sql -f supabase/expansion-1000.sql
```

```bash
PGURL=postgres://postgres@localhost:5433/<local test db> node supabase/tests/sql-test.cjs
```

```bash
PGURL=postgres://postgres@localhost:5433/<local test db> node supabase/tests/mixed-test.cjs
```

The last two need `npm install pg`. Never run `local-shim.sql` on Supabase itself.

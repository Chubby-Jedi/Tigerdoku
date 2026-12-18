# 11 illustrated backdrops + the Northern Lights streak

Status: on the development branch for review. **Not deployed.** Checkpoint before this change: `c66061b` (the live `main`), tagged `pre-backdrops` locally.

Source: `BoucheDoku-11-Backdrops.zip`. I used its 11 scene SVGs and scene CSS. Its data and streak code I adapted rather than copying, for the reasons under "Differences from the pack".

## Unlock schedule

| Level | Backdrop | | Level | Backdrop |
|---|---|---|---|---|
| 0 | Match the level (default) | | 43 | Volcano |
| 3 | Sunset | | 48 | Crystal Grotto |
| 8 | Firefly Hollow | | 53 | Deep Space |
| 13 | Ocean | | 58 | Lantern Festival |
| 18 | Midnight Metro | | 68 | Polar Lights |
| 23 | Candy | | 78 | Jellyfish Drift |
| 28 | Red Rock Run | | 88 | Cloud Parade |
| 33 | Winter | | 98 | Clockwork City |
| 38 | Sakura Mirror | | Exclusive | **Aurora Borealis**: signed in 3 days in a row |

- There are 18 choices in all.
- Unlocks are computed from your last cleared level, so anyone at Level 98 or higher has all 16 regular scenes as soon as the page loads.
- Polar Lights (Level 68) and Aurora Borealis are separate scenes.
- Aurora's unlock level is `Infinity` until the streak is earned, so no level, not even 1000, unlocks it.
- "Match the level" uses the level themes only, so it can never pick Aurora.

## Where it shows up

**Collection → Backdrops**
- Thumbnails of the real scene art, in unlock order, with Aurora last.
- A large preview with an **Equip backdrop** button. Tapping a card previews it; Equip or a double-tap uses it.
- An "✓ Equipped" marker and lock text on locked cards.
- An **EXCLUSIVE** label on Aurora.
- The faces and backdrops sections each keep their own pinned preview. Neither covers the other or slides under the header. That last part was an old bug in the faces preview on phones.

**Random unlocked backdrop each puzzle** (Collection checkbox)
- A new earned scene for each puzzle, never the same one twice in a row.
- Aurora only once it's earned.
- Separate from "Random unlocked face".

**Win popup**
- Heads stay the headline. A regular backdrop unlock is one small line in the normal victory popup: thumbnail, "New backdrop: Firefly Hollow" and a small **Use it** button.

**Returning players**
- A Level 98+ player returning gets one toast: "N new backdrops unlocked from levels you've already cleared!"

## Ambient effects

Each new scene has subtle layers in CSS (`assets/bd-scenes.css`), on top of the pack's particles:

| Scene | Effect |
|---|---|
| Firefly Hollow | Glowing fireflies, soft pulses in the grass |
| Midnight Metro | A streak of train light, flickering neon |
| Red Rock Run | The sun breathes, heat shimmer |
| Sakura Mirror | Swaying petals, moon glow, rippling reflection |
| Crystal Grotto | Crystals glint in turn, drifting floor mist |
| Lantern Festival | Small paper lanterns float up, rooftop glow |
| Polar Lights | Two slow ribbons |
| Jellyfish Drift | Bobbing glows, bubbles, light rays |
| Cloud Parade | Drifting clouds |
| Clockwork City | Occasional shooting star, city glow |
| **Aurora Borealis** | Three rippling, colour-shifting curtains over the scene's slow breathing: the richest effect |

How the effects behave:

- **Effect modes:**
  - Full: everything.
  - Reduced: no motion and no particles. Polar Lights and Aurora keep their curtains, unmoving.
  - Off: no background layer at all.
- **Hidden tabs** pause every animation. They also pause while a dialog is open.
- **Switching scenes** swaps the layers. Nothing is left running.
- **The board is untouched.** The layers sit behind the board, never take clicks, and put no filter on the grid or cells. The grid keeps its thin white lines and the no-outline rule. `tests/board-style.test.cjs`: 127/127.
- **Performance:** transform and opacity animations only.

## Northern Lights streak (`assets/bd-aurora.js`)

**How a day is credited**
- One credit per **local calendar day**, only while **signed in** and only while the page is **visible**: a page load, coming back to the tab, or the first tap or key after midnight on a page left open.
- An existing session counts.
- Refreshes and extra tabs on the same day add nothing.
- A hidden tab, or a visible one nobody touches, never earns anything.

**Dates**
- Days are compared as calendar dates (year/month/day turned into a day number), not as 24-hour gaps.
- Month and year ends, the DST changes (a 23- or 25-hour day) and timezones far from UTC all count correctly. All of these are tested.

**Missing days and the clock**
- A missed day restarts an unfinished streak at Day 1.
- A clock moved backwards gives nothing and doesn't reset the streak.

**Ownership**
- Day 3 earns Aurora **for good**.
- Each account keeps its own streak in this browser (`bd-aurora-v1:<account id>`), separate from the campaign save.
- Signing out locks Aurora again in this browser. If it was equipped, the backdrop falls back to the normal one.

**Tracker**
- Shown on the welcome screen and in the Collection: "NORTHERN LIGHTS · Exclusive Login Reward", with Day 1/2/3 chips.
- The four messages, as specified:
  - "Sign in to begin your Northern Lights streak."
  - "One day down! Two more to go."
  - "You're almost there! Come back tomorrow."
  - "The Northern Lights are yours!"
- Once earned, it collapses to one line.
- It's hidden on copies of the game with no sign-in configured.

**One-time celebration**
- Texts: "EXCLUSIVE BACKDROP UNLOCKED!", "AURORA BOREALIS", "Three days in a row. The Northern Lights are yours!"
- A large preview, animated aurora light and a soft new chime.
- **Equip now** and **Continue** buttons. Esc or clicking outside also skips it.
- No confetti.
- It never equips anything by itself.
- It's shown once per account.
- It waits while a puzzle is in progress or another popup is open.
- It respects mute and Reduced/Off effects, and fits a 360 px phone.

### Limitations (local-only streak)

- **It lives in this browser.** Clearing site data, using another browser, or another device starts the streak over, and loses an earned Aurora there.
- **No protection against changing the device clock.** Someone can fake three days. It's a cosmetic, but it's a real gap.

### Server-backed streak: evaluated, not built

I recommend leaving it **local for now** and adding a server version only if the gaps above matter to you. My reasons:

1. **It would be a new table and RPC on production.** That's more surface to review than the reward is worth today.
2. **A safe server version is not trivial.** Days must be the player's local dates, not UTC. If the client simply sends its timezone offset, someone can switch offsets (±14 h) to collect up to three "days" in one sitting. A sound design needs:
   - the server's own clock;
   - a stored timezone that can change at most once a day;
   - at least ~20 real hours between credits.
3. **The client must never send counts.** The server would compute everything.

If you want it, I'll prepare it as its own migration (`supabase/login-streak.sql` plus a rollback), separate from the leaderboard fix, for approval:

- a `bd_private.login_streaks` table;
- one RPC, `bd_streak_checkin()`, that uses `auth.uid()` and server time and returns the state;
- RLS on, nothing else touched.

## Differences from the pack, and why

- **The schedule lives in one place** (`BACKDROPS` in `assets/bd-cosmetics.js`).
  - The pack's `bd-scenes.js` rewrote levels in another file after load, which is fragile and hard to audit.
  - I did not ship `bd-scenes.js`. Its data is in `bd-cosmetics.js`.
- **`bd-aurora.js` was rewritten**, keeping the pack's core rule (local dates, visible and signed in, consecutive days):
  - adds the once-only celebration state;
  - syncs across tabs;
  - adds a state API for the tracker;
  - no BOM;
  - replaces the pack's unlock toast with the full celebration you specified.
- **The three `bd-ui.js` edits** from the pack's instructions are in, in spirit:
  - the lock text;
  - the `bd-aurora-change` re-render;
  - the `Number.isFinite` level-map filter.
- **Sign-in hooks** went into `onUserChange` and `signOut` in `index.html`, as the pack said.
- **Cache tags bumped:**
  - `bd-cosmetics.js` v4
  - `bd-audio.js` v4
  - `bd-fx.js` v5
  - `bd-ui.js` v5
  - `bd-fx.css` v5
  - `bd-scenes.css` v2
  - `bd-aurora.js` v1

## Tests

| Suite | Result |
|---|---|
| `tests/backdrops.test.cjs` (new) | Schedule; Collection at 1200/390/360 px; layout and clipping; locked Aurora can't be equipped at Level 1000; every scene's art and layers; Full/Reduced/Off; hidden tab; random mode; win note; the full streak (refresh, tabs, hidden/idle tabs, DST start and end, year change, Auckland, missed day, clock back, accounts, sign-out); celebration (once, waits for the puzzle, no auto-equip, mute, reduced, sound control, 360 px) |
| `tests/leaderboard-refresh.test.cjs` (new) | Refresh rules (9 checks) |
| `supabase/tests/leaderboard-fix-test.cjs` (new) | 43 checks |
| Regression | `cosmetics` (168), `variety`, `sound-settings`, `board-style`, `gameplay` with `FULL=1` (plays 1→1000), plus the local online end-to-end suites |

## Needs you (not tested by me)

I have not tested on a real phone, a real Google sign-in, or real calendar days. Please check:

1. On your phone, open the Collection: the scroll, the two pinned previews, and tapping cards, Equip and Random.
2. Look at each new scene on your phone, in Full and in Reduced. Do the effects feel subtle enough, and does the phone stay smooth and cool?
3. **Tester account on the phone:** sign in on three real consecutive days (an existing session counts; just open the page). Check:
   - the tracker reads 1/3 → 2/3;
   - on day 3 the celebration appears once;
   - Equip now works;
   - it doesn't reappear after a refresh.
4. With the phone muted in Settings → Sound, confirm the celebration is silent.
5. Sign out on that browser and confirm Aurora shows as locked.
6. On a desktop browser where you're signed in as ChubbyJedi, confirm your streak there is separate from Tester's.

## Rollback

- **Front end:** revert this commit, or reset the branch to `pre-backdrops`.
- **Saves:** no save data changed format.
  - Cosmetic preferences only gained `bgRandom` (ignored by older code).
  - Streaks are under new `bd-aurora-v1:*` keys, which older code ignores.
- **Unknown backdrop ids:** if an older version is loaded with `backdrop: "metro"` (for example) saved, it falls back to its normal theme.

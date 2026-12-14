# Security Policy

BoucheDoku is a small hobby project: a static puzzle game hosted on GitHub Pages, with an optional shared leaderboard on Supabase (Postgres plus Google sign-in). This policy explains how to report a problem and what to expect.

## Reporting a vulnerability

Please report security issues privately. Do not open a public issue or post details publicly until the problem is fixed.

1. Go to the Security tab of this repository.
2. Click "Report a vulnerability" to open a private advisory.
3. Include what you found, how to reproduce it, and the impact you think it has.

If that option is not available, open a public issue that says only "security contact request" with no technical details, and I will arrange a private channel.

What to expect:

- Acknowledgment within 7 days.
- A fix or a clear explanation within 30 days for valid reports.
- Credit in the fix notes if you want it. Tell me if you would rather stay anonymous.

This is a solo hobby project with no bug bounty. Good-faith reports are appreciated and will not be met with legal action.

## Scope

In scope:

- The game page (index.html) and its JavaScript.
- The leaderboard database functions in `supabase/schema.sql` and `supabase/mixed-campaign.sql`: anything that lets someone record a level without a valid solve, skip levels, change another player's row, lower someone's progress, or read data beyond rank, nickname and level.
- Anything in this repository that exposes a secret, credential, or personal data.

Out of scope:

- Editing your own browser storage to unlock levels locally. The server re-checks everything, so this doesn't reach the shared board.
- Solving boards with a computer solver. Every board has a known unique solution; the server can check a solve is valid, not that a human found it.
- Spam sign-ups or request floods. Handled by Supabase limits and by deleting accounts.
- Denial of service against GitHub Pages. Report that to GitHub.
- Social engineering, physical attacks, and automated scanner output with no demonstrated impact.

## What is public by design

- The puzzle boards, their solutions (any solver can find them), and the face token image.
- All game logic and the database functions.
- The Supabase project URL and anon (publishable) key in `leaderboard-config.js`. The browser needs them. They only allow calling the leaderboard functions, which do their own checks. The service_role key is never in this repository.

## Data handling

- Without signing in, nothing is sent anywhere. Progress, the in-progress board, settings and an optional local name stay in your browser's local storage.
- Signing in uses Google through Supabase Auth. Supabase keeps the account's email and sign-in record; it is never shown on the leaderboard or sent to the page by the game's functions.
- The leaderboard stores only: account ID, the nickname you choose, your last completed level (mixed campaign, plus archived scores from the retired original order), and which boards you've used your hint on (board number and the tile shown). Rank, nickname and level are public; hint records aren't shown to anyone. No dates, times, or solve history.
- No analytics. Supabase sets its own session storage for sign-in.
- **Remove me from the leaderboard** deletes your row. To delete the sign-in record as well, ask me through the private channel above.

## Hardening in place

- Tables live in a private schema the public API can't reach; row-level security is on with no policies, and table privileges are revoked.
- The browser can only call nine functions: the original five (read the board, read your own row, set your nickname, submit a solve, remove your own row) and four campaign-aware ones (read a campaign's board, read your own rows and hints, submit a solve in a campaign, spend a board's hint). Execute rights are granted explicitly; Supabase's defaults are revoked first.
- A solve is accepted only if the player is signed in (not anonymous), the level is exactly their next level, and the placements satisfy every rule on the server's own copy of the board that level plays in that campaign. A claimed level number is never trusted.
- Repeats and replays of earlier levels are no-ops, and submits lock the player's row, so retries and races can't double-count or lower progress.
- Players are keyed by account ID, never by nickname. Nicknames are trimmed, stripped of control characters, capped at 32 characters, and rendered as text.

# Security Policy

BoucheDoku is a small hobby project: a static puzzle game hosted on GitHub Pages. It currently has **no back end**. This policy explains how to report a problem and what to expect.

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
- Anything in this repository that exposes a secret, credential, or personal data.

Out of scope:

- Editing your own browser storage to unlock levels. Progress is local only and affects nobody else.
- Denial of service against GitHub Pages. Report that to GitHub.
- Social engineering, physical attacks, and automated scanner output with no demonstrated impact.

## What is public by design

- The puzzle boards, their solutions (any solver can find them), and the face token image.
- All game logic.

## Data handling

- Nothing is sent anywhere. There are no accounts, analytics, or cookies.
- Your progress, in-progress board, optional display name and settings are kept in your own browser's local storage. Clearing site data removes them.

## Shared leaderboard (not built yet)

A shared leaderboard must not trust the browser. Before one goes live it needs:

- Real player accounts with a stable account ID (names are display only, never identity).
- Authenticated save/score requests.
- Server-side checks that the submitted placements solve the fixed campaign board, and that the level is the player's next unlocked level. A claimed level number is never proof.
- Idempotent writes: retrying a recorded completion changes nothing; replaying an earlier level never lowers progress.
- Names rendered as text, and no contact info stored or shown.

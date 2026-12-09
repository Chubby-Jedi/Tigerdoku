# Security Policy

Tigerdoku is a small hobby project: a static game hosted on GitHub Pages with a Google Apps Script back end that stores leaderboard scores in a Google Sheet. This policy explains how to report a problem and what to expect.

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
- The leaderboard endpoint, meaning anything that lets someone read data they should not see, write to the sheet in a way the validation should block, or break the script for other players.
- Anything in this repository that exposes a secret, credential, or personal data.

Out of scope:

- Fake or inflated leaderboard scores. Times are reported by the browser, so a determined person can post a believable fake time with a valid grid. I know about this, and I remove junk rows by hand.
- Spam or flooding of the public endpoint, and Apps Script quota limits. Volume-based abuse is handled by deleting rows and, if needed, redeploying the script.
- Denial of service against GitHub Pages or Google services. Report those to GitHub or Google.
- Social engineering, physical attacks, and automated scanner output with no demonstrated impact.
- Issues that need a compromised browser, device, or Google account.

## What is public by design

This repository is public, and so is everything the browser needs to run the game. Please do not report these as vulnerabilities:

- The Apps Script web app URL in index.html. The browser has to know it to submit and load scores.
- The scoring and puzzle-generation logic. Puzzles are generated from the date, so everyone gets the same board.
- The validation rules in the back end (name length, minimum solve time, valid grid check).

## Data handling

- The only data collected is the name a player chooses to type, the level, the date, and the solve time. Use a nickname, not a real name.
- Names and times appear on a public leaderboard.
- Nothing is collected beyond that: no accounts, no emails, no analytics, no cookies. The game may keep your last-used name in your own browser storage so you do not have to retype it.
- To have a score or name removed, contact me through the private channel above and I will delete the row from the sheet.

## Hardening in place

- The back end validates every submission: name length and characters, date format, level range, a minimum plausible solve time, and that the submitted grid is a complete valid solution.
- Names are stripped of special characters before being written to the sheet, which blocks spreadsheet formula injection.
- Writes are serialized with a script lock so simultaneous submissions do not overwrite each other.
- The script only has access to its own Google Sheet.
- No API keys, passwords, or tokens are stored in this repository.

## Maintainer notes

- Never commit credentials. If one is ever committed by mistake, rotate it immediately, because deleting the file does not remove it from git history.
- After any change to the Apps Script code, redeploy as a new version or the live URL keeps serving the old code.
- Review the Scores sheet periodically and delete junk or abusive rows.

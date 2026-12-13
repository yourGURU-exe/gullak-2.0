# Gullak — Pocket Money & Savings Tracker

A responsive, browser-based student finance tracker for the IAIB 2026 **BUILD — Financial Literacy** problem statement.

## Features

- **F1 — Add an entry:** Record money in/out with amount, category, date and optional note. Validates required fields, positive amounts, real calendar dates and future transaction dates.
- **F2 — Saved history:** Transactions persist in browser `localStorage` and appear newest-first.
- **F3 — Edit and delete:** Correct transactions, delete entries and undo the latest deletion.
- **F4 — Filter/search:** Search records, filter by category and narrow by date range.
- **F5 — Goal and dashboard:** Income, spending, balance, savings progress, dated goal, daily/weekly savings plan and spending donut chart.
- **F6 — Smart alerts:** Calculates daily savings needed for a dated goal and highlights the largest spending category's share.
- **Bonus:** Fictional demo mode, weekly/monthly recurring entries, CSV export, JSON backup/import, double-confirmation data reset, legal/privacy modals, local MP3 playback, mobile navigation and reduced-motion support.

## Run locally

No build step or backend is required. Download/clone the repository and open `index.html` in a modern browser. Click **Try demo** to load fictional sample records.

## Deploy with GitHub Pages

1. Make the repository public.
2. Keep `index.html`, `styles.css`, `app.js`, `README.md` and `.gitignore` in the repository root.
3. Open **Settings → Pages**.
4. Select **Deploy from a branch**, branch `main`, folder `/ (root)`, then save.
5. Open the published URL in an incognito window and test on a laptop and a small phone screen.

## Data and privacy

- No account, sign-up, backend or external database is required.
- Transactions, savings goal and consent preference are stored in this browser's `localStorage`. Data does not sync between devices or browsers.
- No bank details or payment credentials are collected.
- An MP3 selected by the user is played locally in the browser and is not uploaded. The file must be selected again after a page reload.
- Export JSON backups regularly. Clearing browser site data removes local records.
- Use fictional/sample data for judging; do not enter real personal or financial details.

## Tools and technologies

- **AI assistant:** OpenAI ChatGPT — planning, code generation and documentation.
- **Languages:** HTML5, CSS3 and vanilla JavaScript (ES6+).
- **Storage:** Browser `localStorage`.
- **Charts:** CSS `conic-gradient`; no chart library.
- **Fonts:** Google Fonts — DM Sans, Manrope and Noto Serif Devanagari.
- **Development/hosting:** Browser developer tools, Git, GitHub and GitHub Pages.
- **App builder/framework/backend:** None.

Update this list if any additional AI tool, library, app builder or development tool is used.

## IAIB submission checklist

- [ ] Public GitHub repository with all source files and README.
- [ ] Live link opens without login in an incognito/private window.
- [ ] Test add, validation, refresh persistence, edit, delete/undo, search, filters, goal maths, smart insights and backup/restore.
- [ ] Test on a small phone screen.
- [ ] 2–3 minute explanation video (maximum 3 minutes) via unlisted YouTube or anyone-with-link Google Drive.
- [ ] Submit GitHub, live app and video links before **19 December 2026, 11:59 PM IST**.
- [ ] Keep the live app available until **27 December 2026**.

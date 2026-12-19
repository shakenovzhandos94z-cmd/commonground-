# CommonGround

**A time-bank skill exchange for students and their neighbors. Give an hour, get an hour.**

CommonGround solves one specific problem: asking for help is awkward, and money is tight. Noticeboards, group chats and flyers make it hard to know who nearby can lend a hand — or who would be glad to teach something for an hour.

CommonGround replaces cash with **time credits**. One hour of help = one credit. Give help to earn credits, spend them on something you need, and meet the people who make a place feel like a community.

**Live demo (Vercel):** [commonground-steel.vercel.app](https://commonground-steel.vercel.app/) · **GitHub Pages mirror:** [shakenovzhandos94z-cmd.github.io/commonground-](https://shakenovzhandos94z-cmd.github.io/commonground-/) · **License:** GPL-3.0

![CommonGround home dashboard](docs/preview-home.png)

![CommonGround exchange board](docs/preview-board.png)

---

## What you can do

| Area | What works |
| --- | --- |
| **Home** | Personal greeting, time-bank balance, six category shortcuts, a live feed of the newest swaps, your next swap, and a community-pulse goal that grows as swaps complete. |
| **Exchange board** | All 11 seeded requests and offers, live search across titles/descriptions/people/places, Requests/Offers filter, category chips, Saved-only view, and three sort orders. |
| **Posting** | Post a request or an offer with title, category, time estimate, description, date, time and place. Inline validation, live character counters, and error messages that clear as you fix fields. |
| **Swap details** | Open any swap for the full story, host profile, credit rules, and a bookmark button. |
| **My plans** | Upcoming, Completed and Your posts tabs. Start a swap, message your neighbor, mark it complete to move credits, cancel a swap, swap again, or remove a post. |
| **Time bank** | Starting balance, earned/used totals, a full credit-activity ledger, and a check that stops you spending credits you don't have yet. |
| **Messages** | One conversation per neighbor. Starting a new swap with someone reuses your existing thread and links it to the new plan. Unread tracking, inline sending, and a mobile conversation view. |
| **Notifications** | Reminders, messages, views and credit events; click one to jump straight to the relevant plan, thread or board. |
| **How it works** | A plain-language explainer for the time-credit model, available from the sidebar, profile menu and home page. |
| **Demo tools** | Reset everything from the profile menu (`Reset demo data`) to return to Maya's seeded world. |

Everything is saved in the browser's `localStorage`, so posts, messages, plans and balances survive a refresh. No account, server or install is needed.

---

## Try it in under two minutes

1. **Skim the board** → click **Exchange**. Try searching `laptop`, filtering **Offers → Cooking**, or opening **Saved**.
2. **Help a neighbor** → on the *Calculus II study session* card click **I can help**. It lands in **My plans** with a message thread ready.
3. **Say hello** → in **My plans** click **Message**, send Jordan a note, then go back.
4. **Finish the swap** → click **Mark complete**. The confirmation shows the credit move; after confirming, **+1.5 credits** are banked, the swap moves to **Completed**, and the community total rises from 212 to 213.5 hours.
5. **Spend a credit** → open *I'll tune up your slow laptop* on the board and click **Request swap**, then mark it complete to release 1 credit to Dev.
6. **Run low on credits** → keep booking offers; when your balance can't cover one, CommonGround explains how many more credits you need and offers to filter the board to requests you can help with instead.
7. **Post your own swap** → use **Post to the board** (or the coral **Post** button in the mobile nav). After posting, it appears at the top of the board and under **Your posts**.
8. **Explore the rest** → open a swap for its detail sheet, toggle bookmarks, check **Activity** in the sidebar, and read **How credits work**.

> All people, messages and places are fictional demo content for "Riverside". Maya starts with **3.5 credits**, one upcoming swap with Rosa, one completed swap, and two conversations.

### How credits move

- **You offer help on a request** → nothing changes when you book. When you mark it complete, credits move **to you** (`+hours`).
- **You book an offer** → you need enough credits to start. When you mark it complete, credits move **to your neighbor** (`−hours`).
- **Cancelling** a swap changes nothing.
- Every credit event is recorded in the ledger, and every completed swap adds its hours to the community total.

---

## Run it

There is no build step and no dependency to install.

### Option 0 — open the hosted demo

Open **[commonground-steel.vercel.app](https://commonground-steel.vercel.app/)** — no download needed. The primary site is hosted on Vercel; a mirror is also served by GitHub Pages at **[shakenovzhandos94z-cmd.github.io/commonground-](https://shakenovzhandos94z-cmd.github.io/commonground-/)**.

### Option 1 — just open it

Double-click **`index.html`**. Fonts, photos and scripts are all local, so it works straight from disk in Chrome, Edge, Firefox or Safari.

### Option 2 — tiny local server (Windows, zero dependencies)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1
# then open http://localhost:8080
```

`serve.ps1` is a ~100-line `TcpListener` static server that binds only to `127.0.0.1`. Pass `-Port 9000` if 8080 is taken.

---

## Project structure

```text
.
├── index.html            App shell, icon sprite, modal + toast roots
├── styles.css            Full design system, components, motion, responsive rules
├── data.js               Fictional Riverside seed data + relative-date builders
├── app.js                State, rendering, routing, actions, persistence
├── serve.ps1             Optional zero-dependency local preview server
├── vercel.json           Vercel static hosting + security/cache headers
├── assets/
│   ├── favicon.svg
│   ├── fonts/            Fraunces (roman + italic) & DM Sans variable fonts
│   └── photos/           Local copies of demo portraits + hero photo
├── docs/                 README screenshots
└── README.md
```

### Under the hood

- **Vanilla JavaScript, no framework, no bundler.** Three files (`data.js`, `app.js`, `styles.css`) and a small HTML shell.
- **Hash routing** for `#home`, `#exchange`, `#plans` and `#messages`, so refresh and browser Back/Forward work.
- **Local-first state** in `localStorage` under `commonground-riverside-v1`. Dates in the seed are relative to the day the state is created/reset, so the demo always feels current.
- **Render strategy**: small pure-ish HTML builders; updates re-render only what changed (chrome, view or modal) while preserving keyboard focus and text-caret positions for live search and chat.
- **Security-minded rendering**: all user-entered text is escaped before it enters HTML; only internal, pre-escaped strings are used for rich confirmation copy.
- **Accessibility**: semantic landmarks, a skip link, labelled controls, visible `:focus-visible` styles, `aria-pressed`/`aria-expanded`/`aria-current` states, focus trapping + Escape + focus return for dialogs, live-region toasts, reduced-motion support, and AA-level text contrast for secondary copy.
- **Responsive**: a floating sidebar at desktop widths, then a top bar + bottom navigation with a split chat/inbox flow and bottom-sheet-style modals on phones. Verified down to 360 px wide.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `/` | Focus the global search (on small screens it jumps to the board search) |
| `Tab` / `Shift+Tab` | Cycle between controls; trapped inside an open dialog |
| `Enter` / `Space` | Open a focused "Fresh on the board" item |
| `Escape` | Close a dialog, notification popover or profile menu |

---

## Notes & limitations

CommonGround is a **complete front-end prototype**, intentionally not a production service:

- There is no backend, account system, file upload, moderation queue or real-time messaging. "Messages" are stored locally and neighbors do not actually reply.
- Credits and balances are enforced in the client for the demo. A real deployment would move the ledger and booking rules to a server with authentication and audit logs.
- Notifications, views and "completed" actions are simulated. There is no real payment or money anywhere in the product — by design.
- Suggested next steps: campus/local-authority sign-in, verified neighborhood groups, server-side time bank, reporting/trust & safety tooling, and accessibility testing with real students and residents.

---

## Credits

- **Photography**: demo portraits and hero image from [Unsplash](https://unsplash.com) (free to use under the Unsplash License), downloaded locally so the demo works offline.
- **Fonts**: [Fraunces](https://fonts.google.com/specimen/Fraunces) and [DM Sans](https://fonts.google.com/specimen/DM+Sans) from Google Fonts, licensed under the SIL Open Font License and bundled locally.
- **Icons**: hand-drawn inline SVG in `index.html`.
- **Everything else**: designed and built for this project.

---

## License

The source code of CommonGround is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License v3.0** as published by the Free Software Foundation. See [LICENSE](LICENSE) for the full text.

This program is distributed in the hope that it will be useful, but **without any warranty**; without even the implied warranty of merchantability or fitness for a particular purpose.

Third-party assets keep their own licenses and are not relicensed by the GPL:

- demo photos from Unsplash remain under the [Unsplash License](https://unsplash.com/license);
- Fraunces and DM Sans fonts remain under the [SIL Open Font License 1.1](https://openfontlicense.org/).

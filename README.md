# Ketuk

"Ketuk" is Indonesian for "knock". It finds local businesses whose website is broken, gives you proof to open the conversation with, and lets a team deliver the fix together.

**Live demo:** https://ketukporto.vercel.app (choose **Try the demo**, no account needed)

A portfolio project by **Vivaldi Rasyid**. You can reach me on [LinkedIn](https://www.linkedin.com/in/mvivaldirasyid/).

The idea of selling leads for broken websites exists already (Cluefetch, for example). The name, design, text and code here are new, and teams, shared tokens and projects with a fee split are additions.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3100 and choose **Try the demo**. The database is created and filled on first start, in `data/ketuk.db`.

| Command | What it does |
| --- | --- |
| `npm test` | Token races, permissions, page checks, address safety |
| `npm run typecheck` | TypeScript |
| `npm run build && npm start` | Production build |
| `npm run scan:city -- Bandung --country Indonesia --limit 30 --dry` | Checks real businesses from OpenStreetMap. Leave out `--dry` to save them as leads |

## How it is built

Next.js (App Router, server actions), TypeScript, libSQL and plain CSS.

- **Tokens are a ledger.** A balance is the sum of its rows, so every token can be traced. Unlocking checks the balance and the lock and writes both rows in one write transaction. The tests fire ten unlocks at five tokens and expect exactly five to succeed.
- **Everything belongs to a workspace.** Personal and team workspaces share one model. Each action looks up the member and the workspace on the server.
- **Hidden means not sent.** The name, phone, email, address and website of a locked lead never reach the browser.
- **The checker opens addresses that strangers type.** It accepts domain names only, on standard ports, and verifies the address at connect time and on every redirect, so it can't be aimed at a private network.
- **It doesn't guess.** A blocked check or a cut-off connection is reported as unclear, not as a broken site.
- **Demo visitors get their own sandbox.** They can't use up or remove leads for anyone else, and they are deleted after two days.

## Before real use

- Payments are a demo. `store.buy` is the place for a payment provider's webhook to call.
- There is no email yet, so no address confirmation and no password reset.
- Rate limits are kept in memory, per server.
- Scanned leads are real businesses. Check the rules for cold contact in each country, and update the texts that say the data is invented.
- On a host without a disk, such as Vercel, set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` to a Turso database.

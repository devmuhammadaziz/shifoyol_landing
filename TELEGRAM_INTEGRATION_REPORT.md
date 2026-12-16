# Telegram integration report — ShifoYo‘l landing

Date: 17 December 2026  
Scope: this repository (`shifoyol_landing`) only.

## Canonical map

| Role | Handle | Status on landing |
| --- | --- | --- |
| Main patient bot | `@shifoyol_bot` | Used for all patient CTAs, support, floating contact, 404 |
| Clinic partnership | `@shifoyol_admin` | Unchanged — clinic registration and clinic contact |
| News channel | `@shifo_yol` | Unchanged — labeled “Kanal” |
| `@shifoyol_uz` | — | Not present in public UI |
| `@shifoyol_test_bot` | — | Not present in public UI |
| `@shifoyol_contact_bot` | — | Not present in public UI |
| `@syahifoyol_bot` (typo) | — | Removed earlier; not present |

## What changed

1. Added `js/telegram-config.js` as the single public source of Telegram URLs (no tokens).
2. `js/main.js` runs `syncTelegramLinks()` on load: patient buttons → `@shifoyol_bot?start=site`, clinic links → `@shifoyol_admin`, channel → `@shifo_yol`, and any blocked test/old handles are rewritten to the patient bot.
3. Wired the config into `index.html`, `clinics.html`, `privacy.html`, `terms.html`, `cookies.html`, `404.html`.
4. Replaced the generic README with project-specific Telegram and product documentation.

## Link audit (landing)

Patient / main bot (`https://t.me/shifoyol_bot?start=site`):

- Hero “Telegramda ochish”
- Finale “Telegramda ochish”
- Floating contact button
- Contact section patient bot link
- Footer Telegram icon
- Finale contact CTA with `@shifoyol_bot` hint
- `404.html` “Telegramda ochish”
- Locale FAQ / support copy (`uz`, `ru`, `en`)

Clinic partnership (`https://t.me/shifoyol_admin`) — left as the collaboration bot:

- Header / menu clinic CTA
- Clinic path and support links
- Contact section clinic Telegram
- `clinics.html` CTAs and FAQ

Channel (`https://t.me/shifo_yol`):

- “Kanal” follow links only

## Tokens

- No Telegram bot token exists in this repository.
- No token was added, rotated, or printed.
- Owner must supply the token for `@shifoyol_bot` only over a secure channel to the **bot/API** host, never to the landing frontend.

## Web App / `/start` / app UI

Not available in this workspace:

- Telegram Web App (`Telegram.WebApp`) scripts
- Bot command handlers (`/start`, menus, Rate button)
- In-app profile / support screens that may still point at a test bot

Landing deep link used from the site: `?start=site` on `@shifoyol_bot`. Whether the bot server honors that payload must be verified in the bot repository.

## Owner follow-ups

1. Confirm the production bot token belongs to `@shifoyol_bot` before deploying any bot server change.
2. In `app.shifoyol.uz` and the bot code, replace any remaining `@shifoyol_test_bot` / `@shifoyol_uz` / `@shifoyol_contact_bot` patient links.
3. Keep `@shifoyol_admin` for clinic partnership unless the owner decides otherwise.

# ShifoYo‘l landing

Public marketing site for [ShifoYo‘l](https://shifoyol.uz): patients, clinics, and product entry points.

This repository is the **landing only**. The mobile/web app (`app.shifoyol.uz`), API (`api.shifoyol.uz`), and Telegram bot servers are separate projects.

## Local preview

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`.

Optional: set `API_URL` and run `node scripts/inject-env.js` to rewrite `js/api-config.js`.

## Telegram destinations

Canonical handles are defined in `js/telegram-config.js` (no bot tokens).

| Role | Handle | Public URL |
| --- | --- | --- |
| Main patient bot | `@shifoyol_bot` | `https://t.me/shifoyol_bot?start=site` |
| Clinic partnership | `@shifoyol_admin` | `https://t.me/shifoyol_admin` |
| News channel | `@shifo_yol` | `https://t.me/shifo_yol` |

Do **not** use `@shifoyol_uz`, `@shifoyol_test_bot`, or `@shifoyol_contact_bot` as the main patient bot in the public UI.

Bot tokens must never appear in HTML, JS, locales, logs, or Git. Keep them only on the bot/API host.

## Product links

- Web app: `https://app.shifoyol.uz`
- App Store / Google Play badges are on the homepage
- Landing clinics strip: `GET https://api.shifoyol.uz/v1/landing/clinics`
- Clinic lead form: `POST https://api.shifoyol.uz/v1/landing/contact`

## Structure

```
index.html          Patient landing
clinics.html        Clinic partnership page
privacy.html / terms.html / cookies.html / 404.html
admin/              Landing admin shell (calls remote API)
css/site.css
js/main.js
js/telegram-config.js
js/api-config.js
locales/{uz,ru,en}/translation.json
```

## Notes

- Languages: UZ / RU / EN via `?lang=` and the header switcher.
- Analytics load only after cookie consent.
- `SHIFOYOL_AUDIT_REPORT.md` and `TELEGRAM_INTEGRATION_REPORT.md` describe audit status.

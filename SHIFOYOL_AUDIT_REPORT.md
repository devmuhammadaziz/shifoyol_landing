# ShifoYo'l audit report

Date: 17 December 2026  
Scope of this workspace: the public landing site (`shifoyol_landing`).  
Not in this workspace: `app.shifoyol.uz`, `api.shifoyol.uz`, the clinic database, and the Telegram bot code.

Statuses used below: **FIXED**, **NEEDS OWNER APPROVAL**, **NEEDS LEGAL REVIEW**, **NOT FIXED**.

## 1. What was found

| Problem | Where | Status |
| --- | --- | --- |
| Header wider than a phone screen, so theme, language and menu could not be tapped | Landing | **FIXED** |
| Horizontal page scroll from the hero light beams and a `100vw` backdrop | Landing | **FIXED** |
| Contact control was a wide “Bog‘lanish” pill | Landing | **FIXED** |
| No clear path from the site into the product | Landing | **FIXED** |
| Patient links pointed at `@syahifoyol_bot` | Landing | **FIXED** |
| Analytics and session replay started before consent, at 100% of sessions | Landing | **FIXED** |
| Cookie link had no page | Landing | **FIXED** |
| Clinic request form said “registration complete”, had no consent line and no spam check | Landing | **FIXED** |
| “Thousands of potential patients” was not verifiable | Landing copy | **FIXED** |
| Public API can return admin logins, doctor data, tariffs and internal stats | `api.shifoyol.uz` | **NOT FIXED** |
| Catalog, booking and map require the app/bot and a phone number | `app.shifoyol.uz` | **NOT FIXED** |
| Test clinics, 100/150 so'm prices, duplicate doctors, zero booking counters | Database | **NOT FIXED** |
| Default Tashkent-center coordinates | Database / app | **NOT FIXED** |
| Landing patient links must use only `@shifoyol_bot` | Landing | **FIXED** (see `TELEGRAM_INTEGRATION_REPORT.md`) |
| App / bot-server may still expose test bots | App + bots (out of repo) | **NEEDS OWNER APPROVAL** |
| Medical data hosted in Bulgaria and consent under ZRU-547 | Architecture / legal | **NEEDS LEGAL REVIEW** |
| Company requisites and one app-store developer account | Business | **NEEDS OWNER APPROVAL** |

## 2. What was fixed

### Mobile landing

- Header controls stay inside the screen. At 320px the wordmark hides and the logo mark remains, so language, theme and the menu still fit.
- Language buttons are 36×44px. Theme and menu buttons are 44×44px.
- Desktop navigation stays in the header from 1180px. Narrower widths use the existing hamburger menu.
- Horizontal overflow is clipped, and the decorative beams no longer widen the page.
- Checked in the browser: 320, 768, 1024 and 1440px have `scrollWidth` equal to the viewport. 390px was checked on the same header rules.

### Contact button

- The fixed control is a white circle with the existing ShifoYo'l logo. The word “Bog‘lanish” is only available to screen readers.
- The logo plays a two-beat pulse, with a soft blue glow, then rests. Hover brightens the glow. Press scales the button down slightly.
- The animation is turned off when `prefers-reduced-motion` is set.
- The click still opens `https://t.me/shifoyol_bot?start=site`.

### Path into the product

- App Store and Google Play stay in the hero and the closing section.
- **Telegramda ochish** opens `@shifoyol_bot`.
- **Veb-ilova** opens `https://app.shifoyol.uz`.
- The channel link is labeled **Kanal** and still goes to `@shifo_yol`.
- Clinic registration still opens the on-site form and names `@shifoyol_admin`.

### Landing privacy and quality

- Analytics and Amplitude load only after “Qabul qilish”. Session replay sample is 10%, not 100%.
- `cookies.html` exists. The old injector script is removed from the public pages.
- The clinic form requires a privacy checkbox, says the request was sent, ignores a hidden spam field, and blocks a second send for 60 seconds.
- The clinics page no longer claims “thousands of patients”.
- `?lang=uz|ru|en` is supported, with hreflang links. Unknown URLs can use `404.html`.
- Netlify headers: `X-Frame-Options`, `nosniff`, referrer policy, and a locked-down permissions policy. `/admin` is `noindex` and disallowed in `robots.txt`.

## 3. Files changed in this workspace

Landing pages and styles: `index.html`, `clinics.html`, `css/site.css`, `cookies.html`, `404.html`, `privacy.html`, `terms.html`.  
Behavior: `js/main.js`.  
Copy: `locales/uz/translation.json`, `locales/ru/translation.json`, `locales/en/translation.json`.  
Hosting: `netlify.toml`, `robots.txt`, `sitemap.xml`.  
Admin shell: `admin/index.html`, `admin/dashboard.html`, `admin/login.html` (removed the unused injector; login itself is unchanged).  
This report: `SHIFOYOL_AUDIT_REPORT.md`.

## 4. API endpoints

This repository does not contain the API server. Nothing here can remove fields from a JSON response. Hiding fields in the landing would not fix the leak.

Endpoints this site calls:

| Endpoint | Used by | Protection in this repo |
| --- | --- | --- |
| `GET /v1/landing/clinics` | Public clinic strip | Sends only `Accept`. Renders name and logo. |
| `POST /v1/landing/contact` | Clinic request form | Sends clinic name and phone after consent. |
| `POST /v1/auth/loginAdmin` | `/admin/` | No rate limit exists in this frontend. |
| `GET /v1/landing/admin/me` | Admin session check | Sends `Authorization: Bearer`. |
| `GET` and `POST /v1/landing/admin/clinics` | Admin clinic list | Same bearer token, stored in `localStorage`. |

The public clinics response checked during this work was `{"success":true,"data":{"clinics":[]}}`. That does not prove other public routes are safe.

## 5. What remains

- **NOT FIXED.** Strip admin logins, private doctor data, tariffs, internal stats and settings from every public API route. Split public and admin routers. Add server-side auth, RBAC, login rate limiting and a review of CORS.
- **NOT FIXED.** Guest catalog on `app.shifoyol.uz`: search, specialty, district, sort, services, prices and addresses without Telegram or a phone number. Booking and the personal cabinet should stay authenticated.
- **NOT FIXED.** Do not auto-delete clinics or change prices. The database was not available here, so no suspicious-row list could be produced from live records.
- **NOT FIXED.** Stop saving the center of Tashkent as a real map pin. Require a confirmed point, and show only the address when coordinates are missing.
- **FIXED on landing.** Canonical patient bot is `@shifoyol_bot` (`js/telegram-config.js`). Clinic partnership stays `@shifoyol_admin`. Channel stays `@shifo_yol`. Test/old bots are not linked publicly here.
- **NEEDS OWNER APPROVAL.** Confirm the app and bot server (especially “Rate” / support) no longer open `@shifoyol_test_bot`.
- **NEEDS OWNER APPROVAL.** Legal entity, offer requisites, domain mailbox, and one developer account for App Store and Google Play.
- **NEEDS LEGAL REVIEW.** Where medical data is stored, who can read it, what is sent to Telegram and other processors, and how a person gives, withdraws and deletes consent under article 25 of ZRU-547.

## 6. Owner decisions

1. In the app and bot server, point any remaining “Rate” or support buttons away from `@shifoyol_test_bot`; landing already uses only `@shifoyol_bot` for patients.
2. Give the API repository access so public responses can be reduced on the server.
3. Reset any admin passwords that were returned by a public endpoint. Do this manually. This work did not change any password.
4. Mark test clinics, duplicate doctors and placeholder prices in the database before anyone deletes or edits them.
5. Provide the legal name and tax details if they should appear in the footer. They were not invented.

## 7. Questions for a lawyer

- Does article 25 of ZRU-547 treat symptoms, bookings and medication reminders as special-category data?
- Is hosting or processing that data in Bulgaria lawful, or must it move?
- What text must the patient see before Telegram shares a phone number?
- How must withdrawal and deletion work, and in what time?
- Is the current clinic terms page enough as the clinic offer, or is a separate signed offer required?

No medical-data consent checkbox was added, because a checkbox without a real collection flow would be a fake consent.

## 8. Test results

Checked in the browser on the local site:

- 320px: no horizontal overflow, menu and language controls inside the screen, contact button is a 58px circle.
- 768px and 1024px: no horizontal overflow, hamburger menu is available.
- 1440px: no horizontal overflow, desktop navigation is visible, contact button is a 64px circle with `heartbeat` and `contact-glow`.
- The button href is `https://t.me/shifoyol_bot?start=site`. The visible label is not shown; the accessible name remains.
- “Veb-ilova” points at `https://app.shifoyol.uz`.
- Language, theme and menu scripts still initialize. Clinic login code was not changed.

Not tested here, because the code is not in this workspace: app registration, app login, booking, reminders, doctor catalog, map pins, and the live API authorization rules.

## 9. What to do next

1. Open the API project and remove private fields from public handlers before any new catalog UI is built on top of them.
2. Add login rate limiting and password-reset for exposed admin accounts.
3. Build the guest catalog in `app.shifoyol.uz` only against a response that is safe to show.
4. Review clinic rows with the owner, then correct coordinates and placeholder prices by hand.
5. After the lawyer answers the ZRU-547 questions, add a real consent and deletion flow in the bot and the app.

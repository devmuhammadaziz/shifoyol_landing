/**
 * Canonical Telegram destinations for the ShifoYo‘l landing.
 * No bot tokens belong here — tokens stay on the server / bot host only.
 */
window.SHIFOYOL_TELEGRAM = Object.freeze({
  /** Main patient bot — bookings, support, WebApp entry from the site */
  patientBot: 'https://t.me/shifoyol_bot',
  patientBotStart: 'https://t.me/shifoyol_bot?start=site',
  patientHandle: '@shifoyol_bot',

  /** Clinic partnership / registration (not the patient bot) */
  clinicAdmin: 'https://t.me/shifoyol_admin',
  clinicAdminHandle: '@shifoyol_admin',

  /** Public news channel (not a bot) */
  channel: 'https://t.me/shifo_yol',
  channelHandle: '@shifo_yol',

  /** Never expose these in the public UI */
  blockedPublicHandles: Object.freeze([
    'shifoyol_uz',
    'shifoyol_test_bot',
    'shifoyol_contact_bot',
    'syahifoyol_bot'
  ])
});

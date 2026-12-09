/**
 * LUSA waitlist: saves every sign-up from the site into a Google Sheet
 * and emails you a short notification.
 *
 * SETUP (about 5 minutes, once):
 * 1. Create a new Google Sheet (e.g. "LUSA waitlist") in the account that should own the list.
 * 2. In the sheet: Extensions > Apps Script. Delete the sample code, paste this whole file, save.
 * 3. Change NOTIFY_EMAIL below if needed (leave '' for no notification emails).
 * 4. Deploy > New deployment > type "Web app".
 *      Execute as: Me
 *      Who has access: Anyone
 *    Click Deploy and approve the permissions Google asks for.
 * 5. Copy the Web app URL (ends in /exec) and paste it into index.html:
 *      var WAITLIST_URL = 'https://script.google.com/macros/s/.../exec';
 * 6. Submit a test email on the site; a row should appear in the "Waitlist" tab.
 *
 * If you edit this script later: Deploy > Manage deployments > edit (pencil) >
 * Version: New version > Deploy. The URL stays the same.
 */

const NOTIFY_EMAIL = 'info@lusastudios.com';
const SHEET_NAME = 'Waitlist';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = (e && e.parameter) || {};
    const email = String(p.email || '').trim().toLowerCase().slice(0, 254);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false, error: 'invalid' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      sheet.appendRow(['Signed up', 'Email', 'Consent', 'Page']);
      sheet.setFrozenRows(1);
    }

    // skip duplicates
    const last = sheet.getLastRow();
    if (last > 1) {
      const existing = sheet.getRange(2, 2, last - 1, 1).getValues().flat();
      if (existing.indexOf(email) !== -1) return reply({ ok: true, duplicate: true });
    }

    sheet.appendRow([new Date(), email, p.consent === 'yes' ? 'yes' : 'no', String(p.page || '').slice(0, 100)]);

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(NOTIFY_EMAIL, 'New LUSA waitlist sign-up', email + ' just joined the waitlist.\n\n' + ss.getUrl());
    }
    return reply({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

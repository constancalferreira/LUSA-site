/**
 * LUSA waitlist: saves every sign-up from the site into a Google Sheet
 * and emails you a short notification. Pre-sale sign-ups are stored on their
 * own "Pre-sale" sheet with the selected model, size and fin system.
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
 *    Pre-sale sign-ups create a separate "Pre-sale" tab automatically.
 *
 * If you edit this script later: Deploy > Manage deployments > edit (pencil) >
 * Version: New version > Deploy. The URL stays the same.
 */

const NOTIFY_EMAIL = 'info@lusastudios.com';
const SHEET_NAME = 'Waitlist';
const PRE_SALE_SHEET_NAME = 'Pre-sale';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = (e && e.parameter) || {};
    const email = String(p.email || '').trim().toLowerCase().slice(0, 254);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false, error: 'invalid' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (p.list === 'pre-sale') {
      let preSale = ss.getSheetByName(PRE_SALE_SHEET_NAME);
      if (!preSale) {
        preSale = ss.insertSheet(PRE_SALE_SHEET_NAME);
        preSale.appendRow(['Signed up', 'Email', 'Product', 'Product type', 'Size', 'Fin system', 'Quantity', 'Price', 'Consent']);
        preSale.setFrozenRows(1);
      }

      const product = String(p.product || '').slice(0, 100);
      const productType = String(p.productType || '').slice(0, 100);
      const size = String(p.size || '').slice(0, 20);
      const finSystem = String(p.finSystem || '').slice(0, 40);
      const quantity = Math.max(1, Math.min(5, parseInt(p.quantity, 10) || 1));
      const price = String(p.price || '').slice(0, 30);
      if (!product || !size || !finSystem) return reply({ ok: false, error: 'selection' });

      const lastPreSale = preSale.getLastRow();
      if (lastPreSale > 1) {
        const existing = preSale.getRange(2, 2, lastPreSale - 1, 5).getValues();
        if (existing.some(row => String(row[0]).toLowerCase() === email && row[1] === product && row[3] === size && row[4] === finSystem)) {
          return reply({ ok: true, duplicate: true });
        }
      }

      preSale.appendRow([new Date(), email, product, productType, size, finSystem, quantity, price, p.consent === 'yes' ? 'yes' : 'no']);
      if (NOTIFY_EMAIL) {
        MailApp.sendEmail(NOTIFY_EMAIL, 'New LUSA pre-sale sign-up',
          email + ' joined the pre-sale list.\n\n' +
          'Product: ' + product + (productType ? ' (' + productType + ')' : '') + '\n' +
          'Size: ' + size + '\nFin system: ' + finSystem + '\nQuantity: ' + quantity + '\n\n' + ss.getUrl());
      }
      return reply({ ok: true });
    }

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

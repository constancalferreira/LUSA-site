/**
 * LUSA waitlist: saves every sign-up from the site into a Google Sheet
 * and emails you a short notification. Pre-sale sign-ups are stored on their
 * own "Pre-sale" sheet with the selected model, size and fin system. Every
 * public submission must pass Cloudflare Turnstile verification.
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
 * 6. In Apps Script > Project Settings > Script Properties, add:
 *      TURNSTILE_SECRET = the private secret key from Cloudflare
 *      TURNSTILE_ALLOWED_HOSTNAMES = lusastudios.com,www.lusastudios.com
 *    Add any other live site hostname to that comma-separated list.
 * 7. Put the public site key in index.html at LUSA_TURNSTILE_SITE_KEY.
 * 8. In the editor, select authorizeTurnstileFetch and click Run once to grant
 *    the external-request permission required for Cloudflare verification.
 * 9. Deploy the site and this Apps Script; pre-sale sign-ups use a separate tab.
 *
 * If you edit this script later: Deploy > Manage deployments > edit (pencil) >
 * Version: New version > Deploy. The URL stays the same.
 */

const NOTIFY_EMAIL = 'info@lusastudios.com';
const SHEET_NAME = 'Waitlist';
const PRE_SALE_SHEET_NAME = 'Pre-sale';
const TURNSTILE_SECRET_PROPERTY = 'TURNSTILE_SECRET';
const TURNSTILE_HOSTNAMES_PROPERTY = 'TURNSTILE_ALLOWED_HOSTNAMES';

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (String(p.website || '').trim()) return reply({ ok: true }); // silently discard bot submissions

  const email = String(p.email || '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false, error: 'invalid' });
  if (p.consent !== 'yes') return reply({ ok: false, error: 'consent' });

  const list = String(p.list || '');
  if (list !== 'waitlist' && list !== 'pre-sale') return reply({ ok: false, error: 'list' });
  if (!verifyTurnstileToken(String(p.turnstileToken || ''), list)) return reply({ ok: false, error: 'verification' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (list === 'pre-sale') {
      let preSale = ss.getSheetByName(PRE_SALE_SHEET_NAME);
      if (!preSale) {
        preSale = ss.insertSheet(PRE_SALE_SHEET_NAME);
        preSale.appendRow(['Signed up', 'Email', 'Product', 'Product type', 'Size', 'Fin system', 'Quantity', 'Price', 'Consent']);
        preSale.setFrozenRows(1);
      }

      const product = String(p.product || '').trim().slice(0, 100);
      const productType = String(p.productType || '').trim().slice(0, 100);
      const size = String(p.size || '').trim();
      const finSystem = String(p.finSystem || '').trim();
      const quantity = Number(p.quantity);
      const price = safeSheetText(p.price, 30);
      if (product !== 'Gilreu' || productType !== 'Thruster Set' || !['M', 'L'].includes(size) || !['FCS I', 'FCS II', 'Futures'].includes(finSystem) || !Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
        return reply({ ok: false, error: 'selection' });
      }

      const lastPreSale = preSale.getLastRow();
      if (lastPreSale > 1) {
        const existing = preSale.getRange(2, 2, lastPreSale - 1, 5).getValues();
        if (existing.some(row => String(row[0]).toLowerCase() === email && row[1] === product && row[3] === size && row[4] === finSystem)) {
          return reply({ ok: true, duplicate: true });
        }
      }
      if (isRateLimited(list, email)) return reply({ ok: false, error: 'rate' });

      preSale.appendRow([new Date(), email, product, productType, size, finSystem, quantity, price, 'yes']);
      if (NOTIFY_EMAIL) {
        MailApp.sendEmail(NOTIFY_EMAIL, 'New LUSA pre-sale sign-up',
          email + ' joined the pre-sale list.\n\n' +
          'Product: ' + product + ' (' + productType + ')\n' +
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

    const last = sheet.getLastRow();
    if (last > 1) {
      const existing = sheet.getRange(2, 2, last - 1, 1).getValues().flat();
      if (existing.indexOf(email) !== -1) return reply({ ok: true, duplicate: true });
    }
    if (isRateLimited(list, email)) return reply({ ok: false, error: 'rate' });

    sheet.appendRow([new Date(), email, 'yes', safeSheetText(p.page, 100)]);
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

function verifyTurnstileToken(token, expectedAction) {
  if (!token || token.length > 2048) return false;
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty(TURNSTILE_SECRET_PROPERTY);
  const allowedHosts = String(props.getProperty(TURNSTILE_HOSTNAMES_PROPERTY) || '')
    .split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
  if (!secret || !allowedHosts.length) return false; // fail closed until configured

  try {
    const response = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'post',
      payload: { secret: secret, response: token },
      muteHttpExceptions: true
    });
    if (response.getResponseCode() !== 200) return false;
    const result = JSON.parse(response.getContentText() || '{}');
    return result.success === true && result.action === expectedAction && allowedHosts.indexOf(String(result.hostname || '').toLowerCase()) !== -1;
  } catch (err) {
    console.error('Turnstile verification failed: ' + err);
    return false;
  }
}

function isRateLimited(list, email) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, list + ':' + email);
  const key = 'signup_' + Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
  const cache = CacheService.getScriptCache();
  if (cache.get(key)) return true;
  cache.put(key, '1', 60);
  return false;
}

function safeSheetText(value, maxLength) {
  const text = String(value || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

// Run once from the editor to grant UrlFetchApp's external-request permission.
function authorizeTurnstileFetch() {
  return UrlFetchApp.fetch('https://challenges.cloudflare.com/', { muteHttpExceptions: true }).getResponseCode();
}

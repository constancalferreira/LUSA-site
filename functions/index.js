const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');

const shopifyClientId = defineSecret('SHOPIFY_CLIENT_ID');
const shopifyClientSecret = defineSecret('SHOPIFY_CLIENT_SECRET');
const SHOP = 'xg5j6d-qi.myshopify.com';
const API_VERSION = '2026-10';
const ALLOWED_ORIGINS = new Set([
  'https://lusastudios.com',
  'https://www.lusastudios.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

let cachedToken;
let tokenExpiresAt = 0;

function send(res, status, body) {
  res.status(status).set('Content-Type', 'application/json').send(body);
}

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;

  const response = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: shopifyClientId.value(),
      client_secret: shopifyClientSecret.value(),
    }),
  });
  if (!response.ok) throw new Error(`Shopify token request failed (${response.status})`);

  const token = await response.json();
  cachedToken = token.access_token;
  tokenExpiresAt = Date.now() + token.expires_in * 1000;
  return cachedToken;
}

async function shopifyGraphql(query, variables) {
  const response = await fetch(`https://${SHOP}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': await getAccessToken(),
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`Shopify API request failed (${response.status})`);

  const result = await response.json();
  if (result.errors?.length) throw new Error('Shopify returned a GraphQL error');
  return result.data;
}

exports.joinWaitlist = onRequest(
  {
    region: 'europe-west1',
    cors: false,
    secrets: [shopifyClientId, shopifyClientSecret],
    maxInstances: 5,
  },
  async (req, res) => {
    const origin = req.get('origin');
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
    if (!origin || !ALLOWED_ORIGINS.has(origin)) return send(res, 403, { error: 'origin_not_allowed' });

    const contentLength = Number(req.get('content-length') || 0);
    if (contentLength > 4_000) return send(res, 413, { error: 'request_too_large' });

    const { email, consent, website } = req.body || {};
    if (typeof website === 'string' && website.trim()) return send(res, 200, { ok: true });
    if (consent !== true) return send(res, 400, { error: 'consent_required' });
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return send(res, 400, { error: 'invalid_email' });
    }

    try {
      const cleanEmail = email.trim().toLowerCase();
      const customerData = await shopifyGraphql(
        `mutation WaitlistCustomer($identifier: CustomerSetIdentifiers, $input: CustomerSetInput!) {
          customerSet(identifier: $identifier, input: $input) {
            customer { id }
            userErrors { message }
          }
        }`,
        { identifier: { email: cleanEmail }, input: { email: cleanEmail } },
      );
      const setResult = customerData.customerSet;
      if (setResult.userErrors.length || !setResult.customer?.id) {
        throw new Error('Shopify could not save the customer');
      }

      const consentData = await shopifyGraphql(
        `mutation WaitlistConsent($input: CustomerEmailMarketingConsentUpdateInput!) {
          customerEmailMarketingConsentUpdate(input: $input) {
            userErrors { message }
          }
        }`,
        {
          input: {
            customerId: setResult.customer.id,
            emailMarketingConsent: {
              marketingState: 'SUBSCRIBED',
              marketingOptInLevel: 'SINGLE_OPT_IN',
              consentUpdatedAt: new Date().toISOString(),
            },
          },
        },
      );
      if (consentData.customerEmailMarketingConsentUpdate.userErrors.length) {
        throw new Error('Shopify could not save marketing consent');
      }

      const tagData = await shopifyGraphql(
        `mutation TagWaitlistCustomer($id: ID!, $tags: [String!]!) {
          tagsAdd(id: $id, tags: $tags) { userErrors { message } }
        }`,
        { id: setResult.customer.id, tags: ['lusa-waitlist'] },
      );
      if (tagData.tagsAdd.userErrors.length) throw new Error('Shopify could not tag the customer');

      return send(res, 200, { ok: true });
    } catch (error) {
      // Do not log request data, customer identifiers, or Shopify credentials.
      console.error('Waitlist signup failed:', error.message);
      return send(res, 500, { error: 'signup_failed' });
    }
  },
);

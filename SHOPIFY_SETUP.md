# Connect the LUSA site to Shopify

The product page keeps its current design and creates a Shopify cart through the Storefront API, then sends the shopper straight to Shopify's secure checkout. Shopify handles customer details, shipping, tax calculation, payment and order records. The cart API supports tokenless access for this flow, so no private Shopify credentials are stored in the site code.

The site uses Shopify's `cartCreate` mutation and the returned `checkoutUrl`, as described in Shopify's [Storefront API cart guide](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage).

## 1. Set up the product in Shopify

The **Gilreu** product is active at €84 with four variants. The site has been mapped to those variants.

For a made-to-order product with no fixed stock count, turn **Track quantity** off for every variant. If you have a strict production limit, instead track actual available quantities; only enable **Continue selling when out of stock** when you can fulfill pre-orders and have a clear lead time.

The current product options are:

- **Size:** `M`, `L`
- **Fin System:** `FCS II`, `Futures`

These create four variants. Add accurate product details, shipping weight, and the countries you plan to serve. Configure payment providers, shipping rates, taxes, checkout, and store policies in Shopify before accepting live orders.

If the real product has different options, update the website selectors and the variant map together so every selection points to a real Shopify variant.

## 2. Collect the Shopify variant IDs

To inspect an ID in Shopify Admin, select a variant and read the `variantId=` value in the product page URL. The four IDs from Gilreu have already been recorded in the site configuration below. Shopify also documents [how to find a variant ID](https://help.shopify.com/en/manual/products/variants/find-variant-id).

The store domain is `xg5j6d-qi.myshopify.com`.

## 3. Add the values to the site

The store domain and variant IDs are already filled in in `index.html`. The mapping is:

```js
var SHOPIFY = {
  domain: 'xg5j6d-qi.myshopify.com',
  variantIds: {
    'thruster-drive': {
      M: { 'FCS II': '59446302474623', 'Futures': '59446302540159' },
      L: { 'FCS II': '59446302507391', 'Futures': '59446302572927' }
    }
  }
};
```

Keep the product card's displayed `price` value synchronized with the price set in Shopify; Shopify's price is final at checkout.

## 4. Test the purchase flow

1. Shopify's **Test payment gateway** is currently activated in this store. All orders through it are simulated; real card payments will not work. Deactivate the gateway after testing, or replace it with a real provider before launch. Shopify notes that processing test orders requires a paid plan.
2. Keep Gilreu **Active** while you test. The custom site creates a cart through the Storefront API and redirects to the returned checkout URL instead of opening the Shopify theme storefront. The storefront password was re-enabled after the last test.
3. Run the site locally, choose each size/system combination, and continue to checkout. Complete one simulated payment, then confirm the order appears in Shopify Admin > Orders. For the Test payment gateway, enter `Test payment gateway` as the cardholder name, use `1` for an approved simulation (`2` declines and `3` simulates a gateway failure), any future expiry date, and any three-digit CVV. The order total must exceed the equivalent of $1 USD. This gateway does not support 3D Secure, so it only tests the basic checkout flow and is not suitable for real European card payments. See Shopify's [test order guide](https://help.shopify.com/en/manual/checkout-settings/test-orders/processing-test-order).
4. Turn off test mode when finished. Before launch, configure accurate shipping weight and rates, tax, payment settings, and store policies. Remove the storefront password only when you're ready for public access.

## 5. Connect the LUSA waitlist to Shopify

The waitlist form remains on the LUSA page. Shopify is the only customer list/database: a small Firebase HTTPS Function securely relays each signup to Shopify, records the marketing consent, and adds the `lusa-waitlist` tag. Firebase does not keep a separate copy of the emails. The Shopify credentials stay in Firebase Secret Manager and never go into the website JavaScript.

### Create Shopify API credentials

1. In Shopify Admin, open **Settings > Apps > Develop apps > Build apps in Dev Dashboard** and create an app for this store. The client-credentials method below is for stores owned by the same Shopify organization.
2. Add the Admin API scope **`write_customers`**, release the app version, and install it on the LUSA store. Shopify's current custom-app flow uses the app's Client ID and Client secret to generate short-lived Admin API tokens; the Firebase Function handles this token exchange.
3. Keep the Client secret private. Do not send it in chat or paste it into `index.html`.

See Shopify's [Dev Dashboard app setup](https://shopify.dev/docs/apps/build/dev-dashboard/create-apps-using-dev-dashboard) and [custom-app installation notes](https://help.shopify.com/en/manual/apps/install-setup-apps).

### Deploy the Firebase Function

1. Create or select a Firebase project. In PowerShell, install the CLI (if needed), sign in, and link this folder to that project. Use the `.cmd` launchers to avoid the Windows `npm.ps1` execution-policy issue:

   ```powershell
   npm.cmd install --global firebase-tools
   firebase.cmd login
   firebase.cmd use --add
   ```

   Select the project when prompted. Run the remaining commands from the LUSA project folder.
2. Cloud Functions deployment requires the **Blaze** billing plan. Firebase currently includes no-cost quotas for function invocations and compute on Blaze, but billing is pay-as-you-go if usage exceeds the quotas. Review [Firebase pricing](https://firebase.google.com/pricing) before upgrading.
3. From the project folder, install the function dependency:

   ```powershell
   npm.cmd install --prefix functions
   ```

4. Add the Shopify app credentials as Firebase secrets. The CLI prompts for each value:

   ```powershell
   firebase.cmd functions:secrets:set SHOPIFY_CLIENT_ID
   firebase.cmd functions:secrets:set SHOPIFY_CLIENT_SECRET
   ```

5. Deploy only the waitlist function:

   ```powershell
   firebase.cmd deploy --only functions:joinWaitlist
   ```

6. Copy the HTTPS URL printed by Firebase. In `index.html`, replace the empty `window.LUSA_WAITLIST_ENDPOINT` value with that URL. Deploy the updated site through its existing host. The function allows the LUSA root/www domains and `localhost:5173`; add any alternate production origin in `functions/index.js` before deployment.
7. Test with an email address you control, then confirm Shopify Admin > **Customers** shows the person as subscribed and tagged `lusa-waitlist`. Check the customer's email consent record too. Do not use a real visitor's address for testing.

The form requires customers to check an unchecked marketing-consent box. Before making it public, add a privacy notice explaining who controls the data, that Shopify processes the signup, and how to ask questions or request removal. Shopify's [email subscriber guidance](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/email/subscriber-list-management) explains consent, unsubscribes, segments, and double opt-in.

The function uses Shopify's Admin GraphQL `customerSet` upsert by email, then updates marketing consent and adds the tag without replacing existing tags. The Firebase runtime gets short-lived Admin API access tokens from Shopify, caches each token until near expiry, and does not store raw signup emails in Firebase. Do not put either Shopify credential in the site, a committed file, or chat.

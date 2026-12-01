## Cloudflare deployment

This app deploys to **Cloudflare Pages** (static React build + Pages Functions for `/api/p1/*`).

```bash
npm install
npm run build
npm run deploy
```

- Build output: `build/` (configured in `wrangler.jsonc`)
- API routes: `functions/api/p1/[[path]].js` dispatches to the existing handlers in `server/p1/`
- SPA routing: `public/_redirects` serves `index.html` for client-side routes
- Runtime: `nodejs_compat` enabled for Node APIs used by server handlers

Set the required server env vars in Cloudflare Pages (Settings > Environment variables / Secrets), including `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `P1_SIGNING_PRIVATE_KEY`. Frontend `REACT_APP_*` vars must be present at build time.

## Razorpay P1 webhook

The P1 flow creates a Razorpay Payment Link for the individual plan (`100` paise, i.e. ₹1, by default). Pricing defaults to ₹1 and can be changed from the Admin dashboard (stored in `pricing_config`); env vars `P1_INDIVIDUAL_AMOUNT_PAISE` and `P1_CREDIT_AMOUNT_PAISE` act as bootstrap/fallback defaults. Deploy the Supabase Edge Function in `supabase/functions/razorpay-webhook`, then configure this webhook in Razorpay:

```text
https://voofqluoyxneqjyywjmj.supabase.co/functions/v1/razorpay-webhook
```

Subscribe to `payment_link.paid` and store `RAZORPAY_WEBHOOK_SECRET` as a Supabase Edge Function secret. The webhook validates Razorpay's signature and the image ID/₹1 payment metadata; `/api/p1/verify-payment` performs the final server-side confirmation before returning the access key. Keep `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `P1_SPECIAL_KEY` server-side.

## P1 records

Run `supabase/migrations/20260908_create_p1_records.sql` in the Supabase SQL Editor. Configure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as server-only environment variables in your deployment platform (Cloudflare Pages secrets/vars). The verification endpoint saves the machine ID, generated access key, verification date, payment link ID, and a SHA-256 fingerprint of `P1_SPECIAL_KEY`; the raw secret is never stored. Authenticated users can view the records in the dashboard.

Authenticated dashboard users can also create a manual key by entering a machine ID. The `/api/p1/create-manual-key` endpoint validates the Supabase bearer token before generating and saving the key.

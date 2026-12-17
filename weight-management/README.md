# QUA Nutrition – Weight Management landing page

Static site: plain HTML, CSS and JavaScript. No build step.

```
index.html                  page markup
paid-thank-you/index.html   thank-you page (URL: /paid-thank-you/)
assets/css/style.css        styles + animations
assets/js/app.js            form validation, submission, animations  ← CONFIG at the top
assets/img/qua-logo.png     logo
google-apps-script/Code.gs  Google Sheets receiver (paste into Apps Script, do not upload)
.htaccess / _headers        security headers for Apache or Netlify/Cloudflare
```

## Go-live checklist

1. **Google Sheet**
   - Create a Google Sheet → Extensions → Apps Script → paste `google-apps-script/Code.gs`.
   - Deploy → New deployment → Web app. Execute as **Me**, access **Anyone**. Authorise.
   - Copy the `/exec` URL into `SHEETS_URL` in `assets/js/app.js`.
   - Open the `/exec` URL in a browser: it should show `{"ok":true,...}`.
2. **Webhook**
   - Put your webhook URL in `WEBHOOK_URL` in `assets/js/app.js`.
   - If it is not on Zapier, Make, Pabbly or n8n cloud, add its origin to `connect-src` in the
     Content-Security-Policy meta tag in `index.html`.
   - The webhook receives a form-urlencoded POST with these fields:
     `submission_id, submitted_at, name, phone, email, age, goal, source, page_url, referrer,
     utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, user_agent`.
3. Change `FORM_TOKEN` to the same new value in both `app.js` and `Code.gs`.
4. Replace every `[bracketed]` placeholder and the `0000000000` phone numbers in `index.html`.
5. Ad tracking: if you add Google Ads / GTM / Meta Pixel, add their domains to the CSP.
   The form already fires `gtag('event','generate_lead')`, `fbq('track','Lead')` and a
   `dataLayer` `generate_lead` event when those exist.
6. Upload everything **except** `google-apps-script/` and `README.md` to an HTTPS host.

## How submission works

On submit, the data is sent to the webhook and to Google Sheets **at the same time**
(two parallel requests). Each is retried once on network failure. The visitor is sent to `paid-thank-you/`
if at least one succeeds; if both fail, the visitor sees an error with a WhatsApp link.
Both records share the same `submission_id`, so you can match them up.

## Security notes

- Strict CSP: no inline scripts or styles; only listed domains can be contacted.
- Client- and server-side validation (Apps Script re-validates every field).
- Spam: hidden honeypot field, minimum fill time, 1-minute browser cooldown,
  and the Sheet ignores the same phone number within 10 minutes.
- Spreadsheet formula injection is neutralised before writing to the Sheet.
- Anything in `app.js` is visible to visitors, including the webhook URL. If your webhook
  provider lets you, restrict it to accept only the expected fields.

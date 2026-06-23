# Embedding ELDT LMS in GoHighLevel

This application is designed to run inside a GoHighLevel (GHL) sub-account iframe using JWT authentication stored in `localStorage` (no cookies).

## Recommended iframe dimensions

- **Width:** 100% of the GHL content area (typically 100%)
- **Minimum height:** 600px
- **Initial height:** 800px (auto-resize will adjust)

## Basic iframe snippet

Use `/login` for returning users, or point new students at signup with your school's code:

```html
<!-- Returning students / instructors -->
<iframe
  id="eldt-lms"
  src="https://your-domain.com/login"
  style="width:100%;border:none;min-height:800px;"
  title="ELDT Theory Training"
></iframe>

<!-- New students (replace with your signup code from the dashboard, e.g. ABCD-1234) -->
<iframe
  id="eldt-lms"
  src="https://your-domain.com/join/ABCD1234"
  style="width:100%;border:none;min-height:800px;"
  title="ELDT Student Registration"
></iframe>
```

## Auto-resize listener (required)

Add this script on the **parent page** (GHL Custom Code or page wrapper) so the iframe grows with content:

```html
<script>
  window.addEventListener("message", function (event) {
    if (!event.data || event.data.type !== "eldt-resize") return;
    var iframe = document.getElementById("eldt-lms");
    if (iframe && event.data.height) {
      iframe.style.height = event.data.height + "px";
    }
  });
</script>
```

The LMS sends `{ type: "eldt-resize", height: <document height> }` whenever the page layout changes.

## GoHighLevel Custom Code snippet

In **Settings → Custom Code** (or a funnel/page custom HTML block), paste:

```html
<iframe
  id="eldt-lms"
  src="https://your-domain.com/login"
  style="width:100%;border:none;min-height:800px;"
  allow="clipboard-write"
  title="CDL Theory Training"
></iframe>
<script>
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "eldt-resize") {
      var f = document.getElementById("eldt-lms");
      if (f) f.style.height = e.data.height + "px";
    }
  });
</script>
```

## Custom Menu Link

1. In the GHL sub-account, go to **Settings → Custom Menu Links**
2. Add a new link:
   - **Title:** CDL Theory Training (or your school brand)
   - **URL:** `https://your-domain.com/login`
   - **Open in:** iFrame / Custom Menu Link
3. Save and assign to the appropriate user role(s)

Students and instructors sign in inside the iframe. JWT is stored in the iframe's own `localStorage`.

## Environment: frame-ancestors

Restrict which domains may embed the app via the `ALLOWED_FRAME_ANCESTORS` environment variable:

```env
# Allow GHL and your customer domains
ALLOWED_FRAME_ANCESTORS="'self' https://*.gohighlevel.com https://*.leadconnectorhq.com https://school.example.com"

# Development / testing
ALLOWED_FRAME_ANCESTORS="*"
```

This sets `Content-Security-Policy: frame-ancestors ...` in Next.js middleware and headers. The app does **not** send `X-Frame-Options: DENY`.

## Authentication notes

- Login uses email + password; JWT is returned from `/api/auth/login`
- Token is stored in `localStorage` under key `eldt_auth_token`
- API requests send `Authorization: Bearer <token>`
- No session cookies — required for reliable third-party iframe behavior

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Iframe shows blank/blocked | Check `ALLOWED_FRAME_ANCESTORS` includes the GHL parent origin |
| Login works in new tab but not iframe | Confirm JWT flow (not cookies); redeploy with correct CSP |
| Iframe too short | Ensure parent page includes the `eldt-resize` message listener |
| Student sees no courses | Share your school signup code so students register and pick a course; confirm courses were seeded (`npm run db:seed`) |

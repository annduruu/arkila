# Security check (7 Dec 2026)

A review of the renter site, Admin, the database rules (`arkila-supabase.sql`) and the Google Sheet script.

## Already safe
- **Typed text can't run as code.** Everything a renter types (name, phone, pickup address, notes, trip places) is escaped before Admin or the site shows it. Tested with hostile input.
- **The database is locked down.** Every table has row-level security. The public key can only send a request, check or cancel its own request (it needs that request's private code), read approved vehicles, and read four public settings. Names and phone numbers are visible only to signed-in staff.
- **Spam and abuse limits.** Requests are checked on the server (dates, numbers, size) and limited per device, per phone number, per network address and site-wide. The website can't set its own status or "paid" flag.
- **Admin access.** Staff means a confirmed email on the staff list. The last staff email can't be removed. If two admins edit the same request, neither overwrites the other without noticing.
- **Google Sheet script.** It blocks spreadsheet formula injection and needs a long secret before anyone can read requests.
- **Links that open a new tab** use `noopener`.

## Fixed in this change
- **Map library integrity.** Leaflet loads from a CDN. It now carries an integrity hash, so the browser refuses it if the CDN copy is ever tampered with.
- **Clickjacking on Admin.** Admin now refuses to run inside another site's frame. GitHub Pages can't send the usual header for this, so a script does it instead.
- **Extra browser rules** on all pages: no plugins/embeds (`object-src 'none'`), no `<base>` tag hijacking, forms only post to this site, and a stricter referrer policy.

## Needs you
1. **Supabase: make sure sign-ups are OFF.** Authentication > Sign In / Providers > "Allow new users to sign up" (setup step 4). This can't be checked from the code.
2. **Re-run `arkila-supabase.sql`** in the Supabase SQL Editor so the new bug-report table and `submit_bug` function exist. It is safe to run again.
3. **GitHub Pages: tick "Enforce HTTPS"** (repo Settings > Pages).

## Known limits (no change needed now)
- **The price on a request comes from the renter's browser.** Someone could send a request showing a lower total. Check the price in Admin before you confirm on Messenger. Fixing this properly means working out the price in the database. That can wait until online payment (Phase 2).
- **The Admin sign-in is kept in the browser's storage.** That is normal for this kind of site, but it is why every screen must keep escaping text. A strict policy that blocks inline scripts would need the pages restructured.
- **The Leaflet stylesheet has no integrity hash.** A stylesheet can't run code, and the CDN's exact hash couldn't be confirmed from here.

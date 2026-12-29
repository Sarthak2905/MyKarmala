# जेऊर लोकल हब (Jeur Local Hub)

Marathi news-portal style public website for a village community directory.
Next.js (App Router), TypeScript strict, Tailwind CSS v4, Lucide icons.

## Run it

1. Copy `.env.example` to `.env.local` and fill in `MONGODB_URI`, `AUTH_SECRET` (32+ random characters) and `SEED_VILLAGE_DISTRICT`.
2. Install and prepare the database:

```bash
npm install
npm run db:seed          # creates the Jeur village, default categories and indexes
npm run admin:create -- --email you@example.com --name "Your Name"
```

3. `admin:create` prints a one-time link. Open it in the browser to choose your password (12+ characters), then sign in at http://localhost:3000/admin/login.
4. `npm run dev`, then open http://localhost:3000.

Forgot the password? Run `npm run admin:reset-link -- --email you@example.com` and open the link it prints.

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:coverage`.

## What is on the website

- Homepage: lead story and side stories, latest news, sidebar (gold and silver rates, advertisement, featured businesses), businesses, rentals, services, advertise strip. Every block shows a clear empty state until real records exist; there is no sample data in the code.
- `/news`, `/news/[slug]`, `/businesses`, `/services`, `/rentals`, `/market`, `/health` (each with a `[slug]` page), `/gold-rates`, `/about`, `/contact`, `/advertise`
- `sitemap.xml`, `robots.txt`, Open Graph and canonical addresses, JSON-LD (WebSite, NewsArticle, LocalBusiness, Offer)
- Marathi interface (`lang="mr"`); the admin panel is in English

## Admin panel and authentication (Step 2)

- Open /admin/login (there is deliberately no link to it on the public site). There is no public registration.
- Accounts live in MongoDB. Passwords are hashed with bcrypt (cost 12). Nobody types a password into a terminal: accounts get a one-time setup link.
- Sessions are server-side. The cookie holds a random token (HttpOnly, SameSite=Strict, Secure and `__Host-` prefixed in production); only its hash is stored. Idle timeout 8 hours, absolute limit 24 hours. Logout, password reset and deactivation revoke sessions immediately.
- Role and permissions are read from the database on every request, so a demotion applies at once.
- Login rate limiting is stored in MongoDB (shared across serverless instances): 5 failures per account per address, 20 per address, 50 per account, per 15 minutes.
- Roles: Super Admin, Admin, Editor (news only, plus optional per-user extras), Advertisement Manager. The map is in `src/lib/permissions.ts`.
- Protection layers: `src/proxy.ts` (cheap cookie-shape gate), `requirePermission()` at the top of every admin page, and `authorize()` at the top of every server action.
- The old `ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH_B64` environment variables and `npm run hash-password` no longer exist.

## Pictures with Cloudflare R2 (Step 5)

Businesses and services can have up to 10 pictures each (the first is the cover). Pictures are stored in a Cloudflare R2 bucket and served from your own media domain.

**How it works**
- In the admin form you choose pictures. The browser shrinks big photos, then each one is sent to `POST /api/admin/uploads`.
- The server checks the origin, the sign-in, the permission for that module, the size and a per-person rate limit (60 uploads per 15 minutes). It reads the real file type from the bytes, accepts only still JPG, PNG and WebP, re-encodes the picture and drops all EXIF data (including GPS), then stores two files: `lg.webp` (up to 1600 px) and `sm.webp` (up to 480 px).
- The database stores only a key such as `<villageId>/businesses/<32 random hex>`, never a URL, so the media domain can change later without touching data. File names are never taken from the visitor.
- When a form is saved, new pictures are checked again (right village and module, really uploaded by our server, not used by another record), and pictures you removed are deleted from R2 after the save succeeds. Deleting a business or service deletes its pictures.
- Pictures that were uploaded but never saved are removed by `npm run images:cleanup` (dry run) and `npm run images:cleanup -- --apply` (anything unused and older than 24 hours).

**One-time Cloudflare setup**
1. Cloudflare dashboard > R2 > Create bucket (for example `mykarmala-media`).
2. R2 > Manage API tokens > Create API token > permission "Object Read & Write", limited to that one bucket. Copy the Access Key ID and Secret Access Key.
3. Bucket > Settings > Custom Domains > add `media.yourdomain.com` (your domain must use Cloudflare DNS). Do not use the `r2.dev` address in production.
4. Put the five values in `.env.local` and in Vercel (Production and Preview): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` (for example `https://media.yourdomain.com`). Never commit them. Without them the site works and shows sample pictures, and uploads say storage is not set up.
5. Restart `npm run dev`. Existing records written before Step 5 have no pictures; nothing needs migrating.

## Notes

- Font (Hind, with Devanagari) loads through `next/font/google`, so the first
  `npm run dev` or `npm run build` needs internet access.
- Menu labels and content are Marathi. To change them, edit `src/lib/site.ts` and `src/lib/demo-data.ts`.
- Gold and silver rates are manually managed. Nothing is fetched from a live API.
- Contact details in `src/lib/site.ts` are placeholders. Replace them.
- Not production-ready yet: the remaining content modules (news, rentals, rates, advertisements), the security review and deployment steps come later.

## Content modules (Step 6)

All of these follow the same layers: validation (Zod) -> repository (every query carries the village id) -> service (permission re-checked, audit log) -> server action (`authorize()` first) -> page (`requirePermission()` first).

| Module | Who | Notes |
| --- | --- | --- |
| News | Super Admin, Admin, Editor | Plain-text story (shown with paragraphs, never as HTML), up to 10 pictures (first is the cover), categories, featured flag, SEO fields. A story needs a summary or body to be published. Only archived stories can be deleted. |
| Rentals | Super Admin, Admin | Rent in whole rupees, per month or day, phone or WhatsApp required to publish, "Mark rented" toggle. Visitors see only available listings unless they choose "show rented too". |
| Gold and silver rates | Super Admin, Admin | One screen, pre-filled with the last rates. 22k can never be above 24k. A change of more than 20% against the previous entry needs a tick-box (it is nearly always an extra zero). Entries cannot be dated in the future. Deleting a wrong entry makes the previous one current again. |
| Advertisements | Super Admin, Admin, Advertisement Manager | Draft -> live needs a banner picture and an end date that has not passed. "Expired" is worked out from the dates, so no scheduled job is needed. Payments: not more than the balance, two people paying at once cannot overpay (the second is told to reload). The amount cannot be lowered below what was paid. A live advertisement must be paused before it is deleted or loses its banner. |
| Users | Super Admin | New accounts get a one-time setup link (24 hours), shown once. You cannot deactivate or change the role of yourself, and the last active Super Admin can never be demoted or deactivated. Deactivating signs the person out at once. |
| Activity logs | Super Admin | Filter by area; entries cannot be edited or deleted. |
| Settings | Super Admin | Read-only status of the site address and picture storage. Secrets are never shown. |

Advertisement places: homepage banner (top of the homepage), homepage sidebar, businesses page, sponsored business (top of business pages), news pages. There is no click or view tracking and no rotation: the newest live advertisement for a place is shown.

## Health, Buy & Sell and sections (Step 7)

Added from the owner's handwritten notes. Admin only: visitors cannot post anything.

| Module | Who | Notes |
| --- | --- | --- |
| Health (`/health`, admin `/admin/health`) | Super Admin, Admin, or Editor with the extra permission `health:manage` | Clinics and doctors (with government-scheme hospital flag), private ambulances (regular or cardiac, driver, free or paid), medical stores, diagnostic centres (sonography, CT, MRI, blood/urine, X-ray). Fixed 108 government ambulance banner (not editable). A listing needs a phone to be published. |
| Buy & Sell (`/market`, admin `/admin/market`) | Super Admin, Admin, or Editor with `classifieds:manage` | Residential plots, commercial plots (gala / open land), agricultural land, vehicles. Each category has its own fields; the fields of other categories are always cleared. "Mark sold" keeps the listing visible (greyed) only when the visitor asks for sold ones. |
| Rentals (extended) | as before | House/flat with BHK layout, shop/open land/construction with area and road frontage, vehicle hire (passenger or goods, per trip), event material. Passenger/goods filter on the public page. |
| Sections | Editor and above | Education, sports/yoga, health guidance, tourism, agriculture (success stories, advice), culture, government and readers' corner are news categories shown as a grid on the homepage. |

Privacy rules built in: the vehicle registration number is hidden on public pages (last 4 characters, done on the server, so the real number is never sent to the browser). 7/12 and RC-book documents are never published; they are only "yes / no / unknown" flags. Contact phone numbers are shown on purpose, because that is what a listing is for. Vehicle hire and sale pages carry a "verify yourself, the website is not responsible" notice.

## Orange/navy theme, gaon filter, directory, farm section (Step 8)

- **Theme.** The colours live in `src/app/globals.css`. The token names are still `forest-*` (historical), but their values are now orange and navy, so every page changed at once. On phones there is a bottom bar (`bottom-nav.tsx`): Home, Rentals, a raised "जाहिरात द्या", Contacts, and a sheet with all pages.
- **Gaon (village) filter.** The list is `AREAS` in `src/lib/constants.ts`; a listing stores the slug in `gaon`. Businesses, services, rentals, health, buy & sell and farm listings have a "गाव" select in the admin form and a gaon filter on the public list. The old free-text area/locality field remains as the street detail. No database index was added for `gaon` yet; add one if a list grows large.
- **Important contacts (`/directory`, admin `/admin/contacts`).** Tehsil, police, hospital, electricity, bus depot, railway, panchayat. Needs the `contacts:manage` permission (admin has it; an editor can be granted it). Numbers may be short (108) or landlines.
- **Farm section (`/agriculture`).** Tractor, tools, livestock and farm labour are buy & sell categories (`agri_*`), managed in the same admin screen (`/admin/market`) but listed only on `/agriculture`; `/market` lists the other categories. Labour price means daily wage.
- **Reading corner.** News categories वाचकांचा कट्टा, कविता, जयंती, तालुक्यातील कार्यक्रम; the homepage block shows the newest of them.
- **Search (`/search?q=`).** One phrase across rentals, buy & sell, farm, shops, services, contacts and news (6 results per group, optional gaon).
- **Shop categories.** Run `npm run db:seed` again to add सोनार, मोबाईल, हार्डवेअर, शेती साहित्य (it only adds missing ones).

## Speed and pictures

- Pictures are resized when uploaded (1600 px and 480 px WebP) and served straight from the media domain. List pages use the small file, detail pages the large one.
- Pictures are **lazy** (they load as they approach the screen) and decoded off the main thread. Exactly one picture per page is marked `priority`: the homepage lead story (or the banner advertisement when there is one), the cover of a news or rental detail page, and the first row of the news and rentals lists. Everything else waits.
- Boxes keep their proportions (`aspect-ratio`) before the picture arrives, so the page does not jump.
- The browser opens the connection to the media domain early (`preconnect`).
- Public pages are cached for 60 seconds and refreshed at once when an admin saves a change.

## Security headers

Set for every response from `src/lib/security-headers.ts` (tested): Content-Security-Policy, X-Frame-Options DENY, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy, and HSTS in production.

Honest limit: the CSP still allows inline scripts (`'unsafe-inline'`), because Next.js needs them and removing that needs a per-request nonce, which turns off static caching. Everything else is locked down (no plugins, no framing, images only from this site and the media domain, forms only to this site).

## Deploying on Vercel

1. Push the project to a private GitHub repository (the `.gitignore` already excludes `.env*`).
2. Import it in Vercel. Framework: Next.js. Add the environment variables from `.env.example` (Production and Preview). `NEXT_PUBLIC_SITE_URL` must be your real https address.
3. MongoDB Atlas: allow Vercel's addresses (or 0.0.0.0/0 with a strong password and a database user limited to this database).
4. Run `npm run db:seed` and `npm run admin:create` once from your computer against the production database.
5. After the first deploy open `/sitemap.xml` and `/robots.txt` to check them.

## Known limits

- One village per deployment in practice. The data layer is village-scoped, but there is no host-based routing yet.
- No automated browser (end-to-end) tests are included.
- Advertisement impressions and clicks are not counted.
- Gold and silver rates are typed in by hand; there is no live rate feed.

# Mad Loot waitlist site

Static pre-launch page for [https://getmadloot.com](https://getmadloot.com). Plain HTML and CSS, no build step.

The waitlist form posts to the public Kit form for **Mad Loot Waitlist** (form ID `10249059`) and always applies the `madloot-waitlist` tag. This repo is ready to connect to Cloudflare Pages. DNS has not been changed yet. Privacy, Terms, and Support pages are included.

## Local preview

From this folder:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/` for the landing page, or `http://127.0.0.1:8080/app/` for the desktop web app.

## Go live (free, works from an iPhone)

Recommended: **Cloudflare Pages** plus **GoDaddy DNS**. GitHub Pages is a fine backup if you already have a GitHub account and only need getmadloot.com at first; Cloudflare makes the later `madloot.app` 301 easier.

### A. Put the files in a GitHub repo

1. On your iPhone, open Safari and go to [github.com](https://github.com). Sign in, or create a free account.
2. Tap the **+** menu (or **New repository**). Name it `madloot-site`. Public is simplest. Do not add a README if you are uploading these files (this folder already has one).
3. Open the empty repo, tap **Add file**, then **Upload files**. Upload everything in this folder, including the `fonts` subfolder (you may need a second upload for `fonts/`). Keep the folder structure the same: `index.html` must be at the repo root, not inside another folder.
4. Commit the files.

If uploading a folder from iPhone is awkward, you can also email or AirDrop this `madloot-site` folder to a computer and drag it into the GitHub upload page there.

### B. Publish on Cloudflare Pages (recommended)

1. In Safari, go to [dash.cloudflare.com](https://dash.cloudflare.com) and create a free account, or sign in. You can sign up with the same GitHub account.
2. Open **Workers & Pages** (or **Pages**), tap **Create**, then **Pages** and **Connect to Git**.
3. Authorize GitHub and select the `madloot-site` repo.
4. Framework preset: **None**. Build command: leave empty. Output directory: `/` (or leave blank). Then **Save and Deploy**.
5. When the deploy finishes, open the `*.pages.dev` preview URL and check the page.

### C. Point getmadloot.com (and later madloot.app) in GoDaddy

1. In the Cloudflare Pages project, open **Custom domains** and add `getmadloot.com`. If Cloudflare asks to add `www.getmadloot.com` too, add it. Cloudflare will show the exact DNS records to create.
2. On your iPhone, open the **GoDaddy** app or [dcc.godaddy.com](https://dcc.godaddy.com) and sign in.
3. Open the **getmadloot.com** domain, then **DNS** / **Manage DNS**.
4. Add the records Cloudflare showed. Typical setup (use Cloudflare's values if they differ):
   - **CNAME** (or alias) for `www` pointing to your Cloudflare Pages hostname, such as `madloot-site.pages.dev`.
   - For the apex (`getmadloot.com`), either a **CNAME**/alias to the same Pages hostname if GoDaddy allows it, or the **A** / **ANAME** records Cloudflare lists.
5. Wait for DNS to update (often minutes, sometimes a few hours). In Cloudflare Pages, the custom domain should show as **Active**. HTTPS is issued automatically.
6. After `getmadloot.com` is working, add `madloot.app` and `www.madloot.app` as additional custom domains on the same Pages project, then add the matching records on the **madloot.app** domain in GoDaddy. This project's `_redirects` file will 301 those hosts (and `www.getmadloot.com`) to `https://getmadloot.com`, keeping the path.

Optional later: in GoDaddy, turn on auto-renew (already on for a 3-year term if that was chosen) and, if you want Cloudflare to manage DNS fully, change the domain nameservers to the ones Cloudflare provides. That is not required if the records above already work.

### GitHub Pages backup

1. In the GitHub repo, open **Settings** → **Pages**.
2. Source: **Deploy from a branch**, branch **main** (or **master**), folder **/ (root)**. Save.
3. Under **Custom domain**, enter `getmadloot.com` and save. Check **Enforce HTTPS** once it is available.
4. In GoDaddy DNS for getmadloot.com, add GitHub's current apex **A** records and a **CNAME** for `www` pointing to `YOUR-USERNAME.github.io`.
5. GitHub Pages does not 301 `madloot.app` as cleanly. If you need that redirect, use Cloudflare Pages instead, or put Cloudflare in front of the domain.

### After the site is live

- Submit `https://getmadloot.com/` in [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters). Verify the domain (a DNS TXT record in GoDaddy is the usual method).
- Do not add an App Store button or a launch date until those are real.


## Web app

The desktop web app lives at `/app/` (also `/app.html`, which redirects there). It is a static page that talks to the same live Supabase project as the Mad Loot mobile app. People can browse open giveaways without an account, then sign in to sync entered and saved giveaways.

The public Supabase URL and anon key are in `app/js/config.js`. Do not add a service-role key to this repo.

## Waitlist form

The signup form posts to Kit’s public HTML form endpoint. No API key is used.

- Form: **Mad Loot Waitlist** (hosted form ID `10249059`)
- Endpoint: `POST https://app.kit.com/forms/10249059/subscriptions`
- Email field: `email_address`
- Always applies tag **madloot-waitlist** (`26469645`) via `tags[]`

`waitlist.js` sends the request with `Accept: application/json` so success and error messages stay on this page. Kit returns `status: "success"` for both new and duplicate signups, so someone who signs up twice still sees: "You're on the list. We'll email you when Mad Loot is available."

The Kit landing page at `https://upbeat-hustler-4381.kit.com/8b5e6089ce` can stay unpublished; the subscriptions endpoint still accepts signups. Official Kit docs still say landing pages cannot be *embedded* as a widget; this site uses the public form POST, not Kit’s visual embed.

After you publish the site, submit a real test email, confirm it appears in Kit with the `madloot-waitlist` tag, then cancel or delete that test subscriber if you want a clean list.

## Legal and support pages

- `/privacy` — Privacy Policy (`/privacy.html` redirects here)
- `/terms` — Terms of Service (`/terms.html` redirects here)
- `/support` — Support page (`/support.html` redirects here)

These are linked in the footer on every page and listed in `sitemap.xml`.

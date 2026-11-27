# Aitmaad Engineering — Deep Analysis & Next-Level Roadmap

> Audit date: 2026-11-26 · Repo: `waseem-abbas12/aitmad-engineering` · Reviewer: Claude
> Maqsad: Is site ko industry mein sabse **top-notch, clean aur next-level webapp** banana.

---

## 0. TL;DR (Sab se pehle ye parho)

Site **dekhне mein professional aur feature-rich** hai — 16 pages, 3D hero, bilingual (EN/UR), custom CMS, admin panel. Design aur content ka kaam strong hai.

Lekin neeche **4 aise issues** hain jo abhi "demo" ko "real product" banne se rok rahe hain. Ye blockers hain:

| # | Issue | Asar | Severity |
|---|-------|------|----------|
| 1 | **Vercel par CMS edits save NAHI hote** (filesystem `/tmp` ephemeral hai) | Admin panel production par bekaar | 🔴 Critical |
| 2 | **JWT_SECRET source code mein hardcoded** | Koi bhi admin token forge kar sakta hai | 🔴 Critical |
| 3 | **Uploaded images Vercel par ghayab ho jati hain** (`/tmp`) | Media library production par toot-ti hai | 🔴 Critical |
| 4 | **Tailwind + Three.js + GSAP sab CDN se** (prod build nahi) | Slow load, Google warnings | 🟠 High |

Baaqi report in ko detail mein kholti hai aur phir ek **phase-wise roadmap** deti hai.

---

## 1. Abhi Architecture Kaisa Hai

```
Browser (static HTML pages)  ──fetch──>  /api/*  (Express on Vercel serverless)
       │                                      │
       │  data/*.js, site-content.json        │  getDB() / saveDB()
       ▼                                      ▼
  Frontend render                      cms_data.json  (JSON file "database")
                                              │
                                   syncStaticFiles() rewrites data/*.js
```

**Stack:**
- **Frontend:** Multi-page static HTML (16 pages), vanilla JS ES modules, Tailwind (CDN), GSAP, Three.js r128 — sab CDN se.
- **Backend:** Express 5 (`server/server.js`), Vercel serverless wrapper (`api/index.js`).
- **"Database":** ek JSON file (`server/database/cms_data.json`, ~56KB) + ek near-identical duplicate `default_data.js`.
- **Auth:** JWT (bcrypt password hash), single admin user.
- **Admin:** vanilla JS SPA (`admin/index.html` + `admin/js/admin.js`, 44KB).
- **Deploy:** Vercel (`vercel.json` rewrites).

Ye ek "WordPress/Shopify jaisa CMS khud banane" ki koshish hai — niyat sahi hai, lekin **serverless platform (Vercel) par filesystem ko database banana kaam nahi karta**. Ye sabse bari architectural galti hai.

---

## 2. 🔴 Critical Issues (Pehle in ko fix karo)

### 2.1 Vercel par data persist nahi hota
`server/db.js`:
```js
const DB_PATH = isVercel ? path.join('/tmp', 'cms_data.json') : ...
```
Vercel par har request ek **alag serverless instance** par chal sakti hai, aur `/tmp` **har invocation ke baad khatam** ho jata hai. Natija:
- Admin panel se jo bhi edit karo (project, hero text, metrics), woh **thodi der baad gayab**.
- `saveDB()` mein `syncStaticFiles()` sirf `!isVercel` par chalta hai — yani production par static files bhi update nahi hoti.

**Fix:** JSON-file-DB ko chhoro, ek real managed DB lo:
- **Turso (SQLite)** — sabse simple, free tier, serverless-friendly. ← recommended pehle qadam ke liye.
- ya **Vercel Postgres / Neon**, ya **Supabase** (DB + auth + storage ek jagah).

### 2.2 JWT secret hardcoded hai
`server/middleware/auth.js`:
```js
export const JWT_SECRET = 'aitmaad_industrial_engineering_secure_key_2026';
```
Ye secret **public repo mein saaf likha hai**. Jis ke paas repo access hai woh khud ka valid admin token bana sakta hai aur poora CMS control le sakta hai.

**Fix:**
```js
export const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET env var required');
```
Vercel dashboard → Environment Variables mein ek lamba random secret daalo. Aur git history se purana secret rotate karo (naya set karo taake purana bekaar ho jaye).

### 2.3 Media uploads production par toot-ti hain
`server/routes/media.js` uploads ko `/tmp/uploads` mein rakhta hai Vercel par — wahi ephemeral problem. Images upload ke kuch der baad 404.

**Fix:** **Vercel Blob**, **Cloudinary**, ya **S3/R2** use karo. Multer-disk ko blob-upload se replace karo; DB mein sirf URL store karo.

### 2.4 Admin password security
- Password min length sirf **6** (`auth.js`) — bahut kamzor.
- Ek hi admin user, koi audit log nahi.

**Fix:** min 12 chars, rate-limit login (neeche dekho), aur ho sake to 2FA.

---

## 3. 🟠 Security — Baaqi Issues

| Issue | Jagah | Fix |
|-------|-------|-----|
| **CORS sab ke liye khula** | `app.use(cors())` | Sirf apne domain ko allow: `cors({ origin: 'https://aitmaadengineering.com' })` |
| **Rate limiting nahi** | login + `/api/inquiries` | `express-rate-limit` lagao — brute-force aur spam rukega |
| **Input validation/sanitization nahi** | inquiries, content PUT routes | `zod`/`express-validator` se validate; render se pehle escape (stored XSS risk) |
| **Security headers nahi** | poora app | `helmet` middleware add karo |
| **`express.json({ limit: '20mb' })`** | server.js | 20MB JSON bahut zyada — DoS risk; chhota karo |
| **Error messages raw bhej rahe** | kai routes `err.message` return karte | Production mein generic message; detail sirf log mein |

---

## 4. ⚡ Performance

**Abhi ke bottlenecks:**
1. **Tailwind CDN (`cdn.tailwindcss.com`) — sab 17 pages par.** Ye **sirf dev ke liye** hai; production mein browser console warning deta hai aur poori Tailwind runtime (~bara size) download karta hai. **Proper build (PostCSS/Tailwind CLI) se compile karo** — sirf used classes rahengi.
2. **Three.js r128 (Dec 2020 — bahut purana), GSAP, sab CDN se** — render-blocking, bundle nahi. Modern version + lazy-load (hero viewport mein aane par).
3. **Bari images:** `project-5.webp` 1.3MB, `project-4` 1.2MB, `project-14` 1.1MB. Hero/gallery ke liye **responsive `srcset` + sizes**, aur max ~200–300KB tak compress karo. Thumbnails already hain — in ko list views mein use karo.
4. **Koi bundler/build step nahi** — raw ES modules → har page par kai HTTP requests.
5. **Koi caching/PWA/service worker nahi.**

**Target metrics (Lighthouse):** Performance 90+, LCP < 2.5s, CLS < 0.1, mobile par bhi.

---

## 5. 🔍 SEO / AEO / GEO

Ye tumhare liye khaas important hai (memory mein MTE par bhi SEO/AEO/GEO kaam hai).

**Achha:**
- Homepage par solid meta, OG, Twitter tags, canonical, `Organization` JSON-LD.
- `sitemap.xml`, `robots.txt` maujood.
- Bilingual content.

**Kami (ye fix karo):**
- ❌ **16 mein se 16 inner pages par koi JSON-LD nahi** — sirf homepage par hai. Har page ko structured data chahiye:
  - `LocalBusiness` (address, geo, opening hours, areaServed) — GEO ke liye zaroori.
  - `Service` schema har service page par.
  - `BreadcrumbList` har inner page par.
  - `FAQPage` — AEO/AI-answers ke liye sabse powerful. Har service par 4–6 FAQ.
  - `ImageObject`/`CreativeWork` projects ke liye.
- ❌ **Duplicate page:** `why-aitmaad.html` aur `why-aitmad.html` dono maujood → duplicate content, canonical confusion. Ek rakho, doosre ko 301 redirect.
- ❌ i18n mein `nav_why_aitmaad` key **do baar** define hai (`js/i18n.js`) — cleanup.
- ⚠️ `hreflang` tags (en/ur) add karo bilingual ke liye.
- ⚠️ AEO ke liye: har page par ek saaf, question-style H1/H2 aur concise answer paragraph (AI engines isi ko uthate hain).

---

## 6. 🧹 Code Quality / Clean-ness

- **Duplicate data files:** `cms_data.json` (56KB) aur `default_data.js` (56KB) taqreeban same. Ek source of truth rakho.
- **Duplicate page:** `why-aitmad.html` / `why-aitmaad.html`.
- **No TypeScript, no tests, no linter/formatter** (ESLint + Prettier add karo).
- **Repo mein `scratch/live_admin_fixed.png`** — debug artifact, hata do.
- **`package-lock.json` hai lekin `node_modules` gitignored** — theek, lekin lockfile ko up-to-date rakho.
- Magic numbers aur inline spec-comments (`Spec 5.5`) — theek hain par ek central doc behtar.

---

## 7. 🚀 Next-Level Roadmap (Industry Top-Notch banne ka plan)

### Phase 1 — Blockers fix (Week 1) — *ye kiye baghair prod par kuch bhi "real" nahi*
1. JWT_SECRET → env var, secret rotate.
2. Real DB (Turso/Supabase) par migrate; JSON-file DB hatao.
3. Media → Vercel Blob/Cloudinary.
4. CORS lock, `helmet`, `express-rate-limit`, input validation (zod).

### Phase 2 — Performance & Clean (Week 2)
5. Tailwind ko CDN se hata kar build-time compile.
6. Three.js upgrade + lazy-load; images responsive `srcset` + recompress.
7. Duplicate files/pages cleanup; ESLint + Prettier; `.md` docs consolidate.
8. PWA basics (manifest + service worker + offline shell).

### Phase 3 — SEO/AEO/GEO dominance (Week 3)
9. Har page par JSON-LD (LocalBusiness, Service, Breadcrumb, FAQPage).
10. `hreflang`, per-page unique meta, OG images per page.
11. Blog/insights section (steel building guides) — organic traffic engine.
12. Google Business Profile + local citations align.

### Phase 4 — "Next-level webapp" transform (Week 4+)
Agar tum isay sach much industry-leading banana chahte ho, **framework migration** sabse bara leverage hai:
- **Astro** (best fit): content-heavy, bilingual, static-fast + islands for 3D/interactivity. SEO out-of-the-box. ← **meri top recommendation** is use-case ke liye.
- ya **Next.js** (agar heavy app/CMS dashboard chahiye).
- Headless CMS: **Payload** ya **Sanity** (apne custom JSON-CMS se behtar, battle-tested).
- Features jo tumhein competitors se aage le jayengi:
  - **Interactive quote/cost estimator** (span × length × eave → rough tonnage/price) — lead magnet.
  - **Project filter + map** (Pakistan map par delivered projects).
  - **3D building configurator** (Three.js already base hai — isay konsa shed/warehouse chahiye tak le jao).
  - WhatsApp lead integration (tumhara `+92 327 0831470`), auto-email on inquiry.
  - Admin dashboard par inquiries ke liye analytics + export.

---

## 8. Priority Order (ek line mein)

> **Pehle:** DB + secret + uploads (Phase 1) → **phir:** performance + cleanup (Phase 2) → **phir:** SEO/AEO (Phase 3) → **phir:** Astro + estimator/configurator (Phase 4).

Phase 1 ke baghair site production par bharosay ke qabil nahi; Phase 4 wala kaam site ko **industry mein #1** bana dega.

---

### Main abhi kya kar sakta hoon
Bolo kahan se shuru karun — mera suggestion **Phase 1** se. Main:
- DB migration (Turso) ka code likh sakta hoon,
- security fixes (env secret, helmet, rate-limit, validation) laga sakta hoon,
- ya seedha **Astro par poori site rebuild** ka plan + scaffold bana sakta hoon.

Jo kaho, utha leta hoon. (Yaad rahe: is repo par main edit kar sakta hoon par **push nahi** — woh tumhein khud karna hoga ya Claude GitHub App install karni hogi.)

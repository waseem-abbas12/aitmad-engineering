# Vercel Deployment Setup — Aitmaad Engineering

Ye site ab Vercel par **sahi tareeqe se persist** karti hai. Pehle masla ye tha ke CMS edits aur uploaded images `/tmp` mein jate the jo serverless par gayab ho jata hai. Ab:

- **CMS database → Vercel KV** (private — admin password hashes safe)
- **Media / images → Vercel Blob** (public — images waise bhi public hoti hain)

Local par in dono ki zaroorat nahi — code khud JSON file aur `assets/uploads` par fall back kar leta hai.

---

## Ek baar ka setup (Vercel dashboard mein)

### 1. KV store banao (database ke liye)
1. Vercel dashboard → apna project → **Storage** tab.
2. **Create Database** → **KV** (Upstash Redis) → naam do (e.g. `aitmaad-kv`) → Create.
3. **Connect to Project** → apna project select karo → Connect.
   - Ye khud `KV_REST_API_URL` aur `KV_REST_API_TOKEN` env vars inject kar dega. Haath se kuch likhne ki zaroorat nahi.

### 2. Blob store banao (images ke liye)
1. Storage tab → **Create** → **Blob** → naam do (e.g. `aitmaad-media`) → Create.
2. **Connect to Project** → select → Connect.
   - Ye `BLOB_READ_WRITE_TOKEN` inject kar dega.

### 3. JWT secret set karo (zaroori — security)
1. Project → **Settings → Environment Variables**.
2. Add karo:
   - **Name:** `JWT_SECRET`
   - **Value:** ek lamba random string. Terminal par banao:
     ```
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```
   - Environments: Production + Preview dono par lagao.
3. (Recommended) `ALLOWED_ORIGINS` bhi add karo:
   - **Value:** `https://aitmaadengineering.com,https://www.aitmaadengineering.com`

### 4. Redeploy
Env vars add karne ke baad **Deployments → … → Redeploy** (taake naye vars load hon).

---

## Deploy ke baad (ek baar)
- Admin panel (`/admin`) par login karo aur **foran password change karo** (Settings tab).
- Pehli dafa jab KV khali hoga, app bundled default content se khud seed kar dega.

---

## Local development
```
cp .env.example .env     # JWT_SECRET local ke liye bhar lo (optional)
npm install
npm start                # http://localhost:3000  |  admin: /localhost:3000/admin
```
Local par data `server/database/cms_data.json` mein rehta hai aur `data/*.js` static files auto-sync hoti hain — bilkul pehle jaisa.

---

## Kaise pata chale ke sahi chal raha hai
- Vercel par admin se koi project edit karo → page refresh ke baad bhi change rahe (pehle gayab ho jata tha).
- Image upload karo → URL `...public.blob.vercel-storage.com/...` jaisa aaye, aur refresh ke baad bhi dikhe.

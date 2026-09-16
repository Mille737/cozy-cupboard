# Cozy Cupboard

A cozy phone-friendly list for staple groceries, extra shopping items, and dinner ideas — with optional cloud sync so it works from anywhere.

## Local development

```bash
npm install
cp .env.example .env
# fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

## Cloud setup (first time)

### 1. Supabase (database)

1. Create a free account at [supabase.com](https://supabase.com).
2. **New project** → pick a name, password, and region.
3. Open **SQL Editor** → New query → paste and run everything in `supabase/schema.sql`.
4. Open **Project Settings → API** and copy:
   - Project URL → `VITE_SUPABASE_URL`
   - `anon` `public` key → `VITE_SUPABASE_ANON_KEY`

### 2. Vercel (hosting)

1. Create a free account at [vercel.com](https://vercel.com) (GitHub login is easiest).
2. Push this repo to GitHub, then **Import** it in Vercel.
3. Add the same two env vars in Vercel → Project → Settings → Environment Variables.
4. Deploy. Open the `.vercel.app` URL on your phone → **Add to Home Screen**.

Your lists sync through Supabase using a private household id. On the first device, tap **Copy sync link for other devices** and open that link on your phone or laptop so they share the same cupboard.

## Scripts

- `npm run dev` — local preview
- `npm run build` — production build
- `npm run preview` — preview the production build

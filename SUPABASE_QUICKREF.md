# Quick Reference: Environment Variables Needed

## Add these to Vercel Project Settings → Environment Variables:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs... (your actual key)
```

## Where to find your credentials:

1. Open https://app.supabase.com
2. Click your project
3. Go to: **Settings** → **API**
4. Copy **Project URL** for `NEXT_PUBLIC_SUPABASE_URL`
5. Copy **Anon/Public Key** for `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Local Development (.env.development.local):

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY-HERE
```

## Important:
- Do NOT use the Service Role Key - use only the Anon/Public key
- These variables are safe to expose (NEXT_PUBLIC_ prefix)
- Changes take effect after redeployment/dev server restart
- Never commit credentials to git

## Files Changed:
- `lib/supabase-client.ts` - Now reads from environment variables
- `lib/database.ts` - Fixed addOrderItem() function

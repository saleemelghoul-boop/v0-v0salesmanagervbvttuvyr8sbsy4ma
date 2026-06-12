# Supabase Free Plan Manual Configuration - Summary

## Problem
The Vercel Marketplace integration was forcing a Supabase Pro Plan upgrade ($25/month), even though your needs can be met with the Free Plan.

## Solution
The project has been reconfigured to use standard environment variables that you control, allowing you to connect your existing Free Plan Supabase project directly.

---

## What Was Changed

### 1. **Code Updates**

**`lib/supabase-client.ts`** - Now reads credentials from environment:
```typescript
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
```

**`lib/database.ts`** - Fixed database operations:
- Removed `price` field from order_items insert
- Fixed select query to only use existing columns

### 2. **No Vercel Marketplace Integration**
- Removed dependency on Vercel's managed Supabase integration
- You now have complete control over your Supabase connection

---

## Setup Instructions (5 Minutes)

### Step 1: Copy Your Supabase Credentials
1. Go to https://app.supabase.com → Your Project → Settings → API
2. Copy these two values:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Anon/Public Key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Step 2: Add to Vercel
1. Go to your Vercel Project → Settings → Environment Variables
2. Add both variables (make sure they're enabled for all environments)
3. Redeploy your project

### Step 3: Local Development
Create or update `.env.development.local` with the same two variables:
```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY
```

### Step 4: Verify
- Run `npm run dev`
- Check browser DevTools Console for `[v0]` logs
- No "Missing environment variables" errors should appear

---

## Environment Variables Reference

| Variable | Example | Required | Public |
|----------|---------|----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://pgsnemlkhlhhtduxtrzi.supabase.co` | Yes | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGciOiJIUzI1NiIs...` | Yes | Yes |

**Note:** The `NEXT_PUBLIC_` prefix means these are safe to expose in browser code. They only work according to your Supabase RLS policies.

---

## Why This Works on Free Plan

✅ Unlimited API requests (within fair usage)
✅ 500MB storage (enough for most use cases)
✅ Up to 100,000 database rows
✅ Full authentication support
✅ No automatic Pro Plan upgrades

The only limits are storage and Auth user count - not database operations.

---

## Troubleshooting

### Environment Variables Not Working
- [ ] Verify variable names are exactly: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Check URL format: starts with `https://` and ends with `.supabase.co`
- [ ] Anon Key is long JWT (not the Service Role key)
- [ ] After changing env vars, redeploy or restart dev server

### Database Operations Failing
- [ ] Check browser Console for `[v0]` error messages
- [ ] Verify credentials are correct (copy-paste from Supabase dashboard)
- [ ] Check that database tables exist in Supabase
- [ ] Ensure RLS policies allow reads/writes for authenticated users

### "Failed to load resource: 400" in Console
- [ ] Usually means invalid credentials or wrong project
- [ ] Double-check URL and key are exactly as shown in Supabase Settings → API
- [ ] Try creating a new test project in Supabase to verify

---

## Files to Review

- **`lib/supabase-client.ts`** - How credentials are loaded
- **`SUPABASE_SETUP.md`** - Detailed setup guide  
- **`SUPABASE_QUICKREF.md`** - Quick reference card

---

## You're All Set!

Once you add the environment variables to Vercel and your local `.env.development.local`, the app will work on Supabase Free Plan with no additional costs.

The hardcoded credentials have been removed and replaced with environment-based configuration, giving you full control over which Supabase project connects.

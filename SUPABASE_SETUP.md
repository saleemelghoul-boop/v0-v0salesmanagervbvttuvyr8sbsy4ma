# Manual Supabase Free Plan Setup Guide

This project has been configured to use standard Supabase environment variables instead of the Vercel Marketplace integration. This allows you to use Supabase's Free Plan without any Pro Plan upgrade requirements.

## Step 1: Get Your Supabase Credentials

1. Log in to [Supabase Dashboard](https://app.supabase.com)
2. Select your existing project or create a new one
3. Go to **Settings** → **API**
4. Copy the following values:
   - **Project URL** - This is your `NEXT_PUBLIC_SUPABASE_URL`
   - **Anon/Public Key** - This is your `NEXT_PUBLIC_SUPABASE_ANON_KEY`

The URL looks like: `https://YOUR-PROJECT-REF.supabase.co`
The key is a long JWT token starting with `eyJhbGciOiJIUzI1NiIs...`

## Step 2: Add Environment Variables to Vercel

1. Go to your [Vercel Project Settings](https://vercel.com/dashboard)
2. Click on **Settings** → **Environment Variables**
3. Add these two variables (keep them visible on all environments):

```
NEXT_PUBLIC_SUPABASE_URL = https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = YOUR-ANON-KEY-HERE
```

**Important:** These variables start with `NEXT_PUBLIC_` so they ARE safe to expose in the browser. They can only read/write data according to your Supabase RLS (Row Level Security) policies.

4. Redeploy your project after adding these variables

## Step 3: Local Development Setup

For local development, the app already reads from `.env.development.local` which should have:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY-HERE
```

If this file doesn't exist, create it in the project root directory.

## Step 4: Verify Configuration

Run the dev server and check the browser console:
```bash
npm run dev
```

When you perform any database operation (like creating an order), you should see in the Console tab of DevTools:
- `[v0] Attempting to add order item:` logs
- No "Missing Supabase environment variables" errors

## Step 5: Database Schema Requirements

Make sure your Supabase database has these tables. If you don't have them, you can create them with the SQL editor:

### Required Tables:
- `users` - user accounts and auth
- `customers` - customer information
- `orders` - order records  
- `order_items` - individual items in each order
- `notifications` - user notifications

### Important Schema Notes:

**order_items table must have:**
- `id` (UUID, primary key)
- `order_id` (UUID, foreign key to orders)
- `product_name` (TEXT)
- `quantity` (INTEGER)

Note: The `price` column is **not required** - the app doesn't use it. If your schema includes it, it's fine, but the app won't send it.

## Troubleshooting

### "Missing Supabase environment variables" error
- Check that both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set in your environment
- For local dev, ensure `.env.development.local` is in the project root
- Environment variable names are case-sensitive

### API Calls returning 400 errors
- Check the Supabase project URL is correct (no typos)
- Verify the Anon Key is the correct one (not Service Role Key)
- Check that RLS policies allow the operations you're trying to perform

### Orders/Items not appearing
- Check browser Console for error messages (especially "Supabase error")
- In Supabase dashboard, go to **SQL Editor** and run:
  ```sql
  SELECT COUNT(*) FROM orders;
  SELECT COUNT(*) FROM order_items;
  ```
- Check that RLS policies on these tables allow SELECT/INSERT for authenticated users

## Code Changes Made

The app was updated to read credentials from environment variables:

**lib/supabase-client.ts:**
- Credentials now loaded from `process.env.NEXT_PUBLIC_SUPABASE_URL` and `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Removed hardcoded credentials
- Added validation for missing environment variables

**lib/database.ts:**
- Updated `addOrderItem()` to not send the `price` field
- Fixed `.select()` to only query existing columns

## Why This Works on Free Plan

- Supabase Free Plan provides unlimited database operations
- The only limitation is storage (500MB) and Auth users
- You can add up to 100,000 rows
- This project uses minimal storage

The old Vercel integration was attempting to upgrade you to Pro Plan, but this manual setup avoids that entirely.

## Support

For issues with:
- **Supabase:** Visit https://supabase.com/docs
- **This App:** Check the browser Console for `[v0]` debug logs
- **Environment Variables:** Verify in Vercel Project Settings


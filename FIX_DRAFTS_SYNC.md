## Fix for Manager Drafts Not Syncing to Sales Rep

### Problem
Manager creates drafts and assigns them to Sales Reps, but the "المسودات المحفوظة" tab on the Sales Rep page shows empty list.

### Solution Deployed

I've added **three-layer fallback system** to fetch drafts:

#### Layer 1: Direct Query (Primary)
```javascript
db.getDraftsForSalesRep(salesRepId)
```
- Queries `orders` table directly where `status='draft'` AND `sales_rep_id` matches current user
- Includes full error logging with Supabase error codes

#### Layer 2: Fallback Inspection
```javascript
db.getAllDrafts()
```
- If primary fails, fetches ALL drafts from database to inspect the data
- Shows what's actually stored to debug the issue
- Sample logged to console for inspection

#### Layer 3: Local Storage
- Combines with any locally-created drafts (stored in localStorage)
- Removes duplicates using Set-based deduplication

### To Diagnose the Issue

**Run this SQL in your Supabase SQL Editor:**

```sql
-- See file: SUPABASE_SCHEMA_INSPECTION.sql in the project root
-- Copy and run all queries to inspect your database structure
```

The script will show:
1. All tables in your database
2. Exact columns in the `orders` table
3. Sample draft records
4. RLS policies that might block queries

### Step-by-Step Testing

1. **Open the Sales Rep Dashboard**
   - Go to console (F12) → Console tab
   - Look for `[v0] === LOADING DRAFTS FOR SALES REP ===` logs

2. **Manager creates a draft and assigns it**
   - Should see in logs: `Found X drafts from Supabase for this sales rep`
   - If 0, the fallback will trigger: `All drafts in database: Y`

3. **Inspect the logs**
   - If fallback shows total drafts exist, but none match the sales rep, the `sales_rep_id` might be incorrectly set
   - Check the sample output for `sales_rep_id` values

### Revised Code Files

**Added:**
- `SUPABASE_SCHEMA_INSPECTION.sql` - Diagnostic script to run in Supabase
- `lib/database.ts` - Added `getDraftsForSalesRep()` and `getAllDrafts()`

**Modified:**
- `components/sales-rep/create-order-view.tsx` - New robust `loadData()` with logging and fallbacks

### Expected Console Output

When clicking the "المسودات" tab, you should see:

```
[v0] === LOADING DRAFTS FOR SALES REP ===
[v0] Sales Rep ID: [user-id]
[v0] Fetching drafts from 'orders' table for sales_rep_id: [user-id]
[v0] Successfully fetched 5 drafts from Supabase for sales rep [user-id]
[v0] === DRAFTS LOADED COMPLETE ===
[v0] Final draft count: 5
```

Or if empty:
```
[v0] Found 0 drafts from Supabase for this sales rep
[v0] Trying fallback: fetching ALL drafts to inspect
[v0] Total drafts in database: 8
[v0] After filtering for this rep: 0
```

This tells you there ARE drafts in the database, but none are assigned to this sales rep.

### Next Steps if Still Empty

1. **Check Manager side:** How is `sales_rep_id` being set when creating drafts?
2. **Verify user ID:** Is the Sales Rep's user ID matching what's stored in `sales_rep_id` column?
3. **Run the SQL diagnostic** to see actual data structure
4. **Check RLS policies** - Are there Row-Level Security policies blocking the query?

The fallback system now gives you full visibility into what's actually in your database.

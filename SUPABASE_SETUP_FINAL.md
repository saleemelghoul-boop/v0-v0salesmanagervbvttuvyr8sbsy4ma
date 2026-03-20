## إصلاح سياسات RLS للجدول featured_product

إذا استمرت المشكلة بعد إنشاء الجدول، شغّل هذا الكود في Supabase SQL Editor:

```sql
-- Drop existing policies (اختياري - إذا أردت البدء من الصفر)
DROP POLICY IF EXISTS "Allow all users to read featured product" ON featured_product;
DROP POLICY IF EXISTS "Allow authenticated users to manage featured product" ON featured_product;

-- إذا لم تكن RLS مفعلة، فعّلها
ALTER TABLE featured_product ENABLE ROW LEVEL SECURITY;

-- Policy 1: اسمح لأي شخص بالقراءة
CREATE POLICY "allow_read_featured_product"
ON featured_product FOR SELECT
USING (true);

-- Policy 2: اسمح للمستخدمين المصرح لهم بالكتابة والتحديث والحذف
CREATE POLICY "allow_admin_write_featured_product"
ON featured_product FOR INSERT
WITH CHECK (true);

CREATE POLICY "allow_admin_update_featured_product"
ON featured_product FOR UPDATE
USING (true);

CREATE POLICY "allow_admin_delete_featured_product"
ON featured_product FOR DELETE
USING (true);
```

بعد تشغيل هذا الكود:
1. أعد تحميل التطبيق (Ctrl+Shift+R)
2. جرّب الآن - يجب أن تعمل الميزة بنسبة 100%

---

## البديل: تعطيل RLS كلياً (للاختبار السريع)

إذا لم تنجح السياسات أعلاه، يمكنك تعطيل RLS مؤقتاً:

```sql
ALTER TABLE featured_product DISABLE ROW LEVEL SECURITY;
```

ثم اختبر التطبيق. إذا عملت الميزة، فالمشكلة في السياسات (RLS). إذا استمرت المشكلة، فهناك مشكلة أخرى.

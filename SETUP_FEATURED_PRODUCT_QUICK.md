## حل سريع - أضف جدول المنتج المميز

انسخ هذا الكود وقم بتشغيله في لوحة Supabase:

### الخطوات:
1. اذهب إلى [Supabase Dashboard](https://supabase.com/dashboard)
2. اختر مشروعك
3. اذهب إلى SQL Editor (في الشريط الجانبي)
4. انسخ الكود التالي والصقه
5. اضغط "Run"

### الكود:

```sql
CREATE TABLE IF NOT EXISTS public.featured_product (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  image TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.featured_product ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations" ON public.featured_product
  FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_featured_product_is_active ON public.featured_product(is_active);
```

### بعد تشغيل الكود:
- جدول `featured_product` سيتم إنشاؤه
- RLS سيتم تفعيله
- يمكنك الآن استخدام ميزة المنتج المميز بدون أي مشاكل

### إذا لم تعمل الطريقة الأولى:
جرب هذا الكود المبسط:

```sql
CREATE TABLE featured_product (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT,
  product_name TEXT,
  image TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

هذا كل ما تحتاجه! بعدها ستكون جاهزاً لاستخدام الميزة الجديدة.

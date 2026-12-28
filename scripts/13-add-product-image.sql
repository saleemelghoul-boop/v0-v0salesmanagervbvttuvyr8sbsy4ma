-- Optional product image (external URL or compressed data URL).
-- Existing products stay valid with image_url = NULL.
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS image_url TEXT;

COMMENT ON COLUMN public.products.image_url IS 'Optional product image URL or compressed image data URL';

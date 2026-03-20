import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing environment variables")
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function createTable() {
  try {
    console.log("Creating featured_product table...")

    const { data, error } = await supabase.rpc("exec", {
      sql: `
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
      `,
    })

    if (error) {
      console.error("Error creating table:", error)
      process.exit(1)
    }

    console.log("Table created successfully!")
  } catch (error) {
    console.error("Error:", error)
    process.exit(1)
  }
}

createTable()

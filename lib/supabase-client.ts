import { createClient } from "@supabase/supabase-js"

export const supabaseUrl = "https://pgsnemlkhlhhtduxtrzi.supabase.co"
export const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBnc25lbWxraGxoaHRkdXh0cnppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgwMzMwMzAsImV4cCI6MjA4MzYwOTAzMH0._IgyB9Nq71rfRMAeSXVt4iqPf7z7d3uMA20WvzhoPC0"

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    headers: {
      "x-client-info": "sales-manager-app",
    },
    // Always read fresh rows so deletes and edits show up right away.
    fetch: (input, init) => {
      const method = (init?.method || "GET").toUpperCase()
      return fetch(input, method === "GET" ? { ...init, cache: "no-store" } : init)
    },
  },
  db: {
    schema: "public",
  },
})

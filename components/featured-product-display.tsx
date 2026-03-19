"use client"

import { useEffect, useState } from "react"
import { db, type FeaturedProduct } from "@/lib/database"
import { Card, CardContent } from "@/components/ui/card"
import { Star } from "lucide-react"

export function FeaturedProductDisplay() {
  const [featured, setFeatured] = useState<FeaturedProduct | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadFeatured()

    // Refresh every 30 seconds to check for new featured products
    const interval = setInterval(loadFeatured, 30000)
    return () => clearInterval(interval)
  }, [])

  const loadFeatured = async () => {
    try {
      const data = await db.getFeaturedProduct()
      setFeatured(data)
    } catch (error) {
      console.error("[v0] Error loading featured product:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading || !featured) {
    return null
  }

  return (
    <Card className="border-2 border-yellow-300 bg-gradient-to-r from-yellow-50 to-orange-50 overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
          {/* Image Section */}
          <div className="md:col-span-1 bg-white/50 flex items-center justify-center min-h-[200px]">
            {featured.image ? (
              <img
                src={featured.image}
                alt={featured.product_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex items-center justify-center w-full h-full">
                <Star className="h-16 w-16 text-yellow-300 opacity-30" />
              </div>
            )}
          </div>

          {/* Content Section */}
          <div className="md:col-span-2 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Star className="h-5 w-5 fill-yellow-400 text-yellow-400 animate-pulse" />
                <span className="text-xs font-semibold uppercase tracking-widest text-yellow-700">
                  منتج مميز
                </span>
              </div>
              <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-3">
                {featured.product_name}
              </h3>
              {featured.notes && (
                <p className="text-sm md:text-base text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {featured.notes}
                </p>
              )}
            </div>
            <div className="mt-4 pt-4 border-t border-yellow-200">
              <p className="text-xs text-gray-600">
                ركز على هذا المنتج في الطلبات للحصول على أفضل النتائج
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

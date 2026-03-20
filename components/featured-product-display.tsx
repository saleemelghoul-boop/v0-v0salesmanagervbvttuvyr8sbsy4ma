"use client"

import { useEffect, useState } from "react"
import { db, type FeaturedProduct } from "@/lib/database"
import { Card, CardContent } from "@/components/ui/card"
import { Star } from "lucide-react"

export function FeaturedProductDisplay() {
  const [featured, setFeatured] = useState<FeaturedProduct | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadFeatured()

    // Refresh every 30 seconds to check for new featured products
    const interval = setInterval(loadFeatured, 30000)
    return () => clearInterval(interval)
  }, [])

  const loadFeatured = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await db.getFeaturedProduct()
      setFeatured(data)
    } catch (error) {
      console.error("[v0] Error loading featured product:", error)
      setError("خطأ في تحميل المنتج المميز")
      setFeatured(null)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="h-24 bg-yellow-50 rounded-lg animate-pulse border-2 border-yellow-200" />
    )
  }

  if (error || !featured) {
    return null
  }

  return (
    <Card className="border-2 border-yellow-300 bg-gradient-to-r from-yellow-50 to-orange-50 overflow-hidden shadow-sm">
      <CardContent className="p-0">
        <div className="flex flex-col md:flex-row gap-0">
          {/* Image Section */}
          <div className="w-full md:w-32 flex-shrink-0 bg-white/50 flex items-center justify-center min-h-[150px] md:min-h-[180px]">
            {featured.image ? (
              <img
                src={featured.image}
                alt={featured.product_name}
                className="w-full h-full object-cover"
                onError={() => setError("خطأ في تحميل الصورة")}
              />
            ) : (
              <Star className="h-12 w-12 text-yellow-300 opacity-30" />
            )}
          </div>

          {/* Content Section */}
          <div className="flex-1 p-4 md:p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400 animate-pulse flex-shrink-0" />
                <span className="text-xs font-semibold uppercase tracking-widest text-yellow-700 truncate">
                  منتج مميز
                </span>
              </div>
              <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-2 line-clamp-2">
                {featured.product_name}
              </h3>
              {featured.notes && (
                <p className="text-xs md:text-sm text-gray-700 line-clamp-3 leading-relaxed">
                  {featured.notes}
                </p>
              )}
            </div>
            <div className="mt-3 pt-3 border-t border-yellow-200">
              <p className="text-xs text-gray-600">
                ركز على هذا المنتج في الطلبات
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}


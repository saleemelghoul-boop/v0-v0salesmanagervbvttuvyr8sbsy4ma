"use client"

import { useState, useEffect } from "react"
import { db, type Product, type FeaturedProduct } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Star, X, Upload } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"

export function ManageFeaturedProductView() {
  const [products, setProducts] = useState<Product[]>([])
  const [featuredProduct, setFeaturedProduct] = useState<FeaturedProduct | null>(null)
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [notes, setNotes] = useState("")
  const [image, setImage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [productsData, featuredData] = await Promise.all([
        db.getProducts(),
        db.getFeaturedProduct(),
      ])

      setProducts(productsData || [])
      setFeaturedProduct(featuredData)

      if (featuredData) {
        setSelectedProduct({
          id: featuredData.product_id,
          group_id: "",
          name: featuredData.product_name,
          price: 0,
        })
        setNotes(featuredData.notes || "")
        setImage(featuredData.image || null)
      }
    } catch (error) {
      console.error("[v0] Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      alert("حجم الصورة يجب أن يكون أقل من 5 ميجابايت")
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => {
      const base64String = reader.result as string
      setImage(base64String)
    }
    reader.readAsDataURL(file)
  }

  const handleSaveFeaturedProduct = async () => {
    if (!selectedProduct) {
      alert("يرجى اختيار منتج")
      return
    }

    setIsSaving(true)
    try {
      const success = await db.setFeaturedProduct(
        selectedProduct.id,
        selectedProduct.name,
        image || undefined,
        notes || undefined
      )

      if (success) {
        alert("تم تحديث المنتج المميز بنجاح")
        setIsDialogOpen(false)
        // Reset form
        setNotes("")
        setImage(null)
        setSelectedProduct(null)
        await loadData()
      } else {
        alert("حدث خطأ في تحديث المنتج المميز. يرجى التأكد من إنشاء جدول featured_product في قاعدة البيانات")
      }
    } catch (error) {
      console.error("[v0] Error saving featured product:", error)
      alert("حدث خطأ: " + (error instanceof Error ? error.message : "خطأ غير معروف"))
    } finally {
      setIsSaving(false)
    }
  }

  const handleClearFeaturedProduct = async () => {
    if (!confirm("هل أنت متأكد من حذف المنتج المميز؟")) {
      return
    }

    try {
      const success = await db.clearFeaturedProduct()
      if (success) {
        alert("تم حذف المنتج المميز")
        setFeaturedProduct(null)
        setSelectedProduct(null)
        setNotes("")
        setImage(null)
        await loadData()
      }
    } catch (error) {
      console.error("[v0] Error clearing featured product:", error)
      alert("حدث خطأ")
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="mt-2 text-sm text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">إدارة المنتج المميز</h2>
          <p className="text-sm text-muted-foreground">
            اختر منتجاً لتركيز المندوبين عليه في البيع
          </p>
        </div>
      </div>

      {featuredProduct ? (
        <Card className="border-2 border-yellow-300 bg-yellow-50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                <CardTitle className="text-lg">المنتج المميز الحالي</CardTitle>
              </div>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleClearFeaturedProduct}
              >
                <X className="mr-2 h-4 w-4" />
                حذف
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col md:flex-row gap-4 md:gap-6">
              <div className="w-full md:w-40 flex-shrink-0">
                <h3 className="font-semibold mb-2 text-sm">{featuredProduct.product_name}</h3>
                {featuredProduct.image && (
                  <img
                    src={featuredProduct.image}
                    alt={featuredProduct.product_name}
                    className="rounded-lg w-full h-auto object-cover"
                  />
                )}
              </div>
              <div className="flex-1">
                <h4 className="font-medium mb-2 text-sm text-muted-foreground">الملاحظات</h4>
                <p className="text-sm whitespace-pre-wrap bg-white p-3 rounded border max-h-32 overflow-y-auto">
                  {featuredProduct.notes || "لا توجد ملاحظات"}
                </p>
              </div>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="w-full">
                  تحديث المنتج المميز
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>تحديث المنتج المميز</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>المنتج</Label>
                    <select
                      value={selectedProduct?.id || ""}
                      onChange={(e) => {
                        const product = products.find((p) => p.id === e.target.value)
                        setSelectedProduct(product || null)
                      }}
                      className="w-full px-3 py-2 border rounded-md bg-white text-right"
                    >
                      <option value="">اختر منتجاً</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label>صورة المنتج</Label>
                    <div className="border-2 border-dashed rounded-lg p-4">
                      {image ? (
                        <div className="space-y-2">
                          <img
                            src={image}
                            alt="معاينة"
                            className="rounded max-h-40 w-full object-cover"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => setImage(null)}
                          >
                            <X className="mr-2 h-4 w-4" />
                            إزالة الصورة
                          </Button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-2 cursor-pointer">
                          <Upload className="h-5 w-5 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">أضغط لرفع صورة</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>ملاحظات التركيز (اختياري)</Label>
                    <Textarea
                      placeholder="مثال: ركز على هذا المنتج، فيه هامش ربح عالي..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="text-right resize-none"
                      rows={3}
                    />
                  </div>

                  <Button
                    onClick={handleSaveFeaturedProduct}
                    disabled={!selectedProduct || isSaving}
                    className="w-full"
                  >
                    {isSaving ? "جاري الحفظ..." : "حفظ المنتج المميز"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Star className="mb-4 h-12 w-12 text-muted-foreground opacity-50" />
            <p className="mb-4 text-center text-muted-foreground">لا يوجد منتج مميز حالياً</p>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Star className="mr-2 h-4 w-4" />
                  إنشاء منتج مميز
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>إنشاء منتج مميز</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>المنتج</Label>
                    <select
                      value={selectedProduct?.id || ""}
                      onChange={(e) => {
                        const product = products.find((p) => p.id === e.target.value)
                        setSelectedProduct(product || null)
                      }}
                      className="w-full px-3 py-2 border rounded-md bg-white text-right"
                    >
                      <option value="">اختر منتجاً</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label>صورة المنتج</Label>
                    <div className="border-2 border-dashed rounded-lg p-4">
                      {image ? (
                        <div className="space-y-2">
                          <img
                            src={image}
                            alt="معاينة"
                            className="rounded max-h-40 w-full object-cover"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => setImage(null)}
                          >
                            <X className="mr-2 h-4 w-4" />
                            إزالة الصورة
                          </Button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-2 cursor-pointer">
                          <Upload className="h-5 w-5 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">أضغط لرفع صورة</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>ملاحظات التركيز (اختياري)</Label>
                    <Textarea
                      placeholder="مثال: ركز على هذا المنتج، فيه هامش ربح عالي..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="text-right resize-none"
                      rows={3}
                    />
                  </div>

                  <Button
                    onClick={handleSaveFeaturedProduct}
                    disabled={!selectedProduct || isSaving}
                    className="w-full"
                  >
                    {isSaving ? "جاري الحفظ..." : "إنشاء المنتج المميز"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

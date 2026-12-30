"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { db, type Product, type ProductGroup } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  Plus,
  FolderPlus,
  Package,
  Edit,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileUp,
  LayoutGrid,
  List,
  BookOpen,
  Loader2,
  Images,
  Contact,
  Megaphone,
  Settings2,
} from "lucide-react"
import {
  buildOrderImagePath,
  createOrderImageKey,
  deleteOrderImageByPath,
  getOrderImagePathFromUrl,
  getOrderImageUploadErrorMessage,
  uploadOrderImage,
} from "@/lib/order-image-upload"
import { DraftImportDialog } from "@/components/admin/draft-import-dialog"
import { DraftHighlightSettingsDialog } from "@/components/admin/draft-highlight-settings"
import { DraftInfoSettingsDialog } from "@/components/admin/draft-info-settings"
import { PortalNoticeSettingsDialog } from "@/components/admin/portal-notice-settings"
import { PortalLayoutSettingsDialog } from "@/components/admin/portal-layout-settings"
import { ProductCard, type ProductViewMode } from "@/components/admin/product-card"
import { ProductDialog } from "@/components/admin/product-dialog"
import { DraftGroupVisual } from "@/components/sales-rep/draft-reference-picker"

export function ManageProductsView() {
  const [groups, setGroups] = useState<ProductGroup[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false)
  const [isProductDialogOpen, setIsProductDialogOpen] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [isHighlightsDialogOpen, setIsHighlightsDialogOpen] = useState(false)
  const [isInfoDialogOpen, setIsInfoDialogOpen] = useState(false)
  const [isNoticesDialogOpen, setIsNoticesDialogOpen] = useState(false)
  const [isPortalLayoutDialogOpen, setIsPortalLayoutDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<ProductGroup | null>(null)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set())
  const [viewMode, setViewMode] = useState<ProductViewMode>("grid")
  const [groupForm, setGroupForm] = useState({ name: "", description: "", image: "" })
  const [isProcessingGroupImage, setIsProcessingGroupImage] = useState(false)
  const groupUploadKeyRef = useRef("")

  useEffect(() => {
    loadData()
    const interval = setInterval(() => {
      loadData()
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  const loadData = async () => {
    try {
      const [loadedGroups, loadedProducts] = await Promise.all([db.getProductGroups(), db.getProducts()])
      setGroups(Array.isArray(loadedGroups) ? loadedGroups : [])
      setProducts(Array.isArray(loadedProducts) ? loadedProducts : [])
    } catch (error) {
      console.error("[v0] Error loading draft catalog:", error)
      setGroups([])
      setProducts([])
    } finally {
      setLoading(false)
    }
  }

  const startEditGroup = (group: ProductGroup) => {
    groupUploadKeyRef.current = `group-${group.id}`
    setEditingGroup(group)
    setGroupForm({ name: group.name, description: group.description || "", image: group.image || "" })
    setIsGroupDialogOpen(true)
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      alert("يرجى اختيار ملف صورة صالح")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("حجم الصورة يجب أن يكون أقل من 5 ميجابايت")
      return
    }

    if (!groupUploadKeyRef.current) {
      groupUploadKeyRef.current = editingGroup ? `group-${editingGroup.id}` : createOrderImageKey("group")
    }

    setIsProcessingGroupImage(true)
    try {
      const path = buildOrderImagePath("catalog/groups", groupUploadKeyRef.current)
      const imageUrl = await uploadOrderImage(file, path)
      setGroupForm((previous) => ({ ...previous, image: imageUrl }))
    } catch (error) {
      console.error("[v0] Error uploading group image:", error)
      alert(getOrderImageUploadErrorMessage(error))
    } finally {
      setIsProcessingGroupImage(false)
    }
  }

  const openAddProduct = () => {
    setEditingProduct(null)
    setIsProductDialogOpen(true)
  }

  const startEditProduct = (product: Product) => {
    setEditingProduct(product)
    setIsProductDialogOpen(true)
  }

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isProcessingGroupImage) return
    try {
      if (editingGroup) {
        await db.updateProductGroup(editingGroup.id, {
          name: groupForm.name,
          description: groupForm.description,
          image: groupForm.image,
        })
        if (editingGroup.image && editingGroup.image !== groupForm.image) {
          const previousPath = getOrderImagePathFromUrl(editingGroup.image)
          const nextPath = getOrderImagePathFromUrl(groupForm.image)
          if (previousPath && previousPath !== nextPath) {
            await deleteOrderImageByPath(previousPath)
          }
        }
        alert("تم تعديل المجموعة بنجاح!")
      } else {
        await db.addProductGroup({
          name: groupForm.name,
          description: groupForm.description,
          image: groupForm.image,
        })
        alert("تم إضافة المجموعة بنجاح!")
      }
      setGroupForm({ name: "", description: "", image: "" })
      setEditingGroup(null)
      groupUploadKeyRef.current = ""
      setIsGroupDialogOpen(false)
      await loadData()
    } catch (error) {
      console.error("[v0] Error saving group:", error)
      alert("حدث خطأ أثناء حفظ المجموعة")
    }
  }

  const handleDeleteGroup = (groupId: string) => {
    if (confirm("هل أنت متأكد من حذف هذه المجموعة؟ سيتم حذف جميع الأصناف المرتبطة بها.")) {
      ;(async () => {
        await db.deleteProductGroup(groupId)
        await loadData()
        alert("تم حذف المجموعة وجميع أصنافها")
      })()
    }
  }

  const handleDeleteProduct = (productId: string) => {
    if (confirm("هل أنت متأكد من حذف هذا الصنف؟")) {
      ;(async () => {
        await db.deleteProduct(productId)
        await loadData()
        alert("تم حذف الصنف")
      })()
    }
  }

  const toggleGroupExpansion = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(groupId)) {
        next.delete(groupId)
      } else {
        next.add(groupId)
      }
      return next
    })
  }

  const toggleProductExpansion = (productId: string) => {
    setExpandedProducts((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
      } else {
        next.add(productId)
      }
      return next
    })
  }

  const renderProductCollection = (
    groupProducts: Product[],
    groupName: string,
    gridClassName = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4",
  ) => (
    <div className={viewMode === "grid" ? gridClassName : "flex flex-col gap-2.5"}>
      {groupProducts.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          groupName={groupName}
          viewMode={viewMode}
          expanded={expandedProducts.has(product.id)}
          onToggle={() => toggleProductExpansion(product.id)}
          onEdit={() => startEditProduct(product)}
          onDelete={() => handleDeleteProduct(product.id)}
        />
      ))}
    </div>
  )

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">إدارة الدرافت</h2>
            <p className="text-sm text-muted-foreground">المجموعات والأصناف</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setIsHighlightsDialogOpen(true)}>
            <Images className="h-4 w-4" />
            بطاقات الدرافت
          </Button>
          <Button size="sm" variant="outline" onClick={() => setIsInfoDialogOpen(true)}>
            <Contact className="h-4 w-4" />
            أيقونات الدرافت
          </Button>
          <Button size="sm" variant="outline" onClick={() => setIsNoticesDialogOpen(true)}>
            <Megaphone className="h-4 w-4" />
            إشعارات البوابة
          </Button>
          <Button size="sm" variant="outline" onClick={() => setIsPortalLayoutDialogOpen(true)}>
            <Settings2 className="h-4 w-4" />
            إعدادات البوابة
          </Button>
          <Button size="sm" onClick={() => setIsImportDialogOpen(true)}>
            <FileUp className="h-4 w-4" />
            استيراد من PDF
          </Button>
        </div>
      </div>

      <Tabs defaultValue="groups" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="groups">المجموعات</TabsTrigger>
          <TabsTrigger value="products">الأصناف</TabsTrigger>
        </TabsList>

        <TabsContent value="groups" className="space-y-4">
          <div className="flex justify-end">
            <Dialog
              open={isGroupDialogOpen}
              onOpenChange={(open) => {
                setIsGroupDialogOpen(open)
                if (open && !editingGroup) {
                  groupUploadKeyRef.current = createOrderImageKey("group")
                }
                if (!open) {
                  setEditingGroup(null)
                  setGroupForm({ name: "", description: "", image: "" })
                  groupUploadKeyRef.current = ""
                  setIsProcessingGroupImage(false)
                }
              }}
            >
              <DialogTrigger asChild>
                <Button size="sm" className="shadow-[0_0_0_2px_oklch(0.7_0.15_60)]">
                  <Plus className="ml-2 h-4 w-4" />
                  إضافة مجموعة
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingGroup ? "تعديل المجموعة" : "إضافة مجموعة جديدة"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleAddGroup} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="group_name">اسم المجموعة</Label>
                    <Input
                      id="group_name"
                      placeholder="مثال: أدوية القلب"
                      value={groupForm.name}
                      onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                      required
                      className="text-right"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="group_desc">الوصف</Label>
                    <Textarea
                      id="group_desc"
                      placeholder="وصف اختياري"
                      value={groupForm.description}
                      onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
                      className="text-right"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="group_image">صورة المجموعة (اختياري)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="group_image"
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleImageUpload}
                        disabled={isProcessingGroupImage}
                        className="flex-1"
                      />
                      {isProcessingGroupImage && (
                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          جاري الرفع...
                        </span>
                      )}
                    </div>
                    {groupForm.image && (
                      <div className="relative mt-2 overflow-hidden rounded-xl border border-border bg-muted/50 dark:bg-brand-white">
                        <img
                          src={groupForm.image || "/placeholder.svg"}
                          alt="Preview"
                          className="aspect-[4/3] w-full object-contain p-3 mix-blend-multiply"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => setGroupForm({ ...groupForm, image: "" })}
                          disabled={isProcessingGroupImage}
                          className="absolute left-2 top-2"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <Button
                    type="submit"
                    disabled={isProcessingGroupImage}
                    className="w-full shadow-[0_0_0_2px_oklch(0.7_0.15_60)]"
                  >
                    {isProcessingGroupImage
                      ? "جاري رفع الصورة..."
                      : editingGroup
                        ? "حفظ التعديلات"
                        : "إضافة المجموعة"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {groups.length === 0 ? (
            <Card className="rounded-2xl border-dashed border-border bg-muted/20 shadow-none hover:shadow-none">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FolderPlus className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="text-center text-muted-foreground">لا توجد مجموعات</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => {
                const groupProducts = products.filter((p) => p.group_id === group.id)
                const isExpanded = expandedGroups.has(group.id)

                return (
                  <Card key={group.id} className="overflow-hidden rounded-2xl border-border bg-card">
                    <CardContent className="p-4">
                      <div
                        className="flex cursor-pointer items-start gap-3"
                        onClick={() => toggleGroupExpansion(group.id)}
                      >
                        <DraftGroupVisual
                          groupName={group.name}
                          imageUrl={group.image}
                          size="list"
                          frameClassName="rounded-xl bg-muted/50 ring-border dark:bg-brand-white"
                          imageClassName="p-1.5 mix-blend-multiply"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">{group.name}</h3>
                            {isExpanded ? (
                              <ChevronUp className="h-5 w-5 text-primary" />
                            ) : (
                              <ChevronDown className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                          {group.description && (
                            <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
                          )}
                          <p className="numeric mt-2 text-xs text-muted-foreground">
                            عدد الأصناف: {groupProducts.length}
                          </p>
                        </div>
                        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => startEditGroup(group)}
                            className="shadow-[0_0_0_1px_oklch(0.7_0.15_60)]"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteGroup(group.id)}
                            className="shadow-[0_0_0_1px_oklch(0.7_0.15_60)]"
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </div>

                      {isExpanded && groupProducts.length > 0 && (
                        <div className="mt-4 border-t pt-4">
                          <h4 className="mb-2 text-sm font-semibold text-primary">الأصناف:</h4>
                          {renderProductCollection(
                            groupProducts,
                            group.name,
                            "grid grid-cols-2 gap-3 sm:grid-cols-3",
                          )}
                        </div>
                      )}

                      {isExpanded && groupProducts.length === 0 && (
                        <div className="mt-4 border-t pt-4 text-center">
                          <p className="text-sm text-muted-foreground">لا توجد أصناف في هذه المجموعة</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="products" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="طريقة عرض الأصناف"
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1"
            >
              <Button
                type="button"
                size="sm"
                variant={viewMode === "grid" ? "default" : "ghost"}
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className="h-8 gap-1.5 px-2.5 text-xs"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                شبكة
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "list" ? "default" : "ghost"}
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className="h-8 gap-1.5 px-2.5 text-xs"
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                قائمة
              </Button>
            </div>
            <Button
              size="sm"
              disabled={groups.length === 0}
              onClick={openAddProduct}
              className="shadow-[0_0_0_2px_oklch(0.7_0.15_60)]"
            >
              <Plus className="ml-1 h-4 w-4" />
              إضافة صنف
            </Button>
          </div>

          {groups.length === 0 ? (
            <Card className="rounded-2xl border-dashed border-border bg-muted/20 shadow-none hover:shadow-none">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-center text-muted-foreground">قم بإضافة مجموعة أولاً</p>
              </CardContent>
            </Card>
          ) : products.length === 0 ? (
            <Card className="rounded-2xl border-dashed border-border bg-muted/20 shadow-none hover:shadow-none">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Package className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="text-center text-muted-foreground">لا توجد أصناف</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {groups.map((group) => {
                const groupProducts = products.filter((p) => p.group_id === group.id)
                if (groupProducts.length === 0) return null

                return (
                  <section key={group.id} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <DraftGroupVisual
                          groupName={group.name}
                          imageUrl={group.image}
                          size="sm"
                          frameClassName="rounded-lg bg-muted/50 ring-border dark:bg-brand-white"
                          imageClassName="p-1 mix-blend-multiply"
                        />
                        <h3 className="truncate text-sm font-semibold text-primary">{group.name}</h3>
                      </div>
                      <span className="numeric shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                        {groupProducts.length}
                      </span>
                    </div>
                    {renderProductCollection(groupProducts, group.name)}
                  </section>
                )
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ProductDialog
        open={isProductDialogOpen}
        onOpenChange={(open) => {
          setIsProductDialogOpen(open)
          if (!open) setEditingProduct(null)
        }}
        groups={groups}
        editingProduct={editingProduct}
        onSaved={loadData}
      />

      <DraftImportDialog
        open={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        groups={groups}
        products={products}
        onImported={loadData}
      />

      <DraftHighlightSettingsDialog open={isHighlightsDialogOpen} onOpenChange={setIsHighlightsDialogOpen} />

      <DraftInfoSettingsDialog open={isInfoDialogOpen} onOpenChange={setIsInfoDialogOpen} />

      <PortalNoticeSettingsDialog open={isNoticesDialogOpen} onOpenChange={setIsNoticesDialogOpen} />

      <PortalLayoutSettingsDialog
        open={isPortalLayoutDialogOpen}
        onOpenChange={setIsPortalLayoutDialogOpen}
      />
    </div>
  )
}

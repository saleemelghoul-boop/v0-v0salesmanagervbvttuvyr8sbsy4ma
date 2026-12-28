"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect } from "react"

type Language = "ar" | "en"

type LanguageContextType = {
  language: Language
  setLanguage: (lang: Language) => void
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextType>({
  language: "ar",
  setLanguage: () => {},
  t: () => "",
})

const translations: Record<Language, Record<string, string>> = {
  ar: {
    "app.title": "triaq-jadid",
    "nav.orders": "طلبياتي",
    "nav.customers": "عملائي",
    "nav.notifications": "الإشعارات",
    "nav.create": "طلبية جديدة",
    "nav.admin": "الإدارة",
    "button.delete": "حذف",
    "button.confirm": "تأكيد",
    "button.cancel": "إلغاء",
    "button.edit": "تعديل",
    "button.add": "إضافة",
    "button.save": "حفظ",
    "message.deleteConfirm": "هل أنت متأكد من حذف هذه الطلبية نهائياً؟",
    "message.deleteSuccess": "تم حذف الطلبية بنجاح",
    "message.deleteCustomerConfirm": "هل أنت متأكد من حذف هذا العميل؟",
    "message.deleteCustomerSuccess": "تم حذف العميل بنجاح",
    "message.customerAdded": "تم إضافة العميل بنجاح!",
    "message.customerUpdated": "تم تعديل العميل بنجاح!",
    "message.error": "حدث خطأ",
    "customers.manage": "إدارة العملاء",
    "customers.pharmacies": "الصيدليات والعملاء",
    "customers.addNew": "إضافة عميل جديد",
    "customers.editTitle": "تعديل العميل",
    "customers.addTitle": "إضافة عميل جديد",
    "customers.noCustomers": "لا يوجد عملاء مضافين",
    "customers.addToStart": "قم بإضافة عملائك للبدء",
    "customers.name": "اسم العميل / الصيدلية",
    "customers.namePlaceholder": "مثال: صيدلية الشفاء",
    "customers.phone": "رقم الهاتف",
    "customers.phonePlaceholder": "07XX XXX XXXX",
    "customers.area": "المنطقة",
    "customers.areaPlaceholder": "مثال: الكرادة، المنصور...",
    "customers.address": "العنوان التفصيلي",
    "customers.notes": "ملاحظات",
    "customers.notesPlaceholder": "ملاحظات إضافية",
    "customers.saveChanges": "حفظ التعديلات",
    "customers.createOrder": "إنشاء طلبية",
    "customers.draftOrder": "طلب درافت",
    "customers.searchPlaceholder": "ابحث عن العميل باسم أو هاتف أو عنوان...",
    "customers.noResults": "لم يتم العثور على عملاء",
    loading: "جاري التحميل...",
    "createOrderView.title": "إنشاء طلبية جديدة",
    "createOrderView.description": "أنشئ طلبية جديدة بإضافة صور أو نص الطلبية",
    "createOrderView.refresh": "تحديث",
    "createOrderView.selectCustomer": "اختر العميل",
    "createOrderView.noCustomers": "لا يوجد عملاء - قم بإضافة عملاء أولاً",
    "createOrderView.selectCustomerPlaceholder": "اختر عميلاً من القائمة",
    "createOrderView.writeOrderText": "كتابة نص الطلبية",
    "createOrderView.writeOrderTextDescription": "اكتب وصف الطلبية بالتفاصيل (اختياري)",
    "createOrderView.writeOrderTextPlaceholder": "مثال: أحتاج إلى 100 علبة من الفيتامينات...",
    "createOrderView.textWritten": "تم كتابة {count} حرف",
    "createOrderView.attachImages": "إرفاق الصور",
    "createOrderView.attachImagesDescription": "أضف صور من المنتجات المطلوبة",
    "createOrderView.captureImage": "التقاط صورة",
    "createOrderView.selectFromGallery": "من المعرض",
    "createOrderView.image": "صورة",
    "createOrderView.saveDraft": "حفظ كمسودة",
    "createOrderView.sendToManager": "إرسال للمدير",
    "createOrderView.sending": "جاري الإرسال...",
    "createOrderView.draftReference": "الدرافت (مرجع)",
    "createOrderView.draftReferenceDescription":
      "اختر أصنافاً من كتالوج الدرافت كمرجع للطلبية. البيع النهائي والطباعة يتمّان من إدارة الطلبيات.",
    "createOrderView.selectDraft": "اختيار من الدرافت",
    "createOrderView.changeDraft": "تعديل اختيار الدرافت",
    "createOrderView.noDraftSelected": "لم يتم اختيار أصناف من الدرافت بعد",
    "createOrderView.draftReferenceBlockTitle": "— مرجع الدرافت —",
    "draftPicker.title": "اختيار من الدرافت",
    "draftPicker.description":
      "اختيار مرجعي مساعد فقط — البيع النهائي والطباعة يتمّان عبر إدارة الطلبيات.",
    "draftPicker.searchPlaceholder": "ابحث باسم الصنف أو الكود أو المجموعة...",
    "draftPicker.allGroups": "كل المجموعات",
    "draftPicker.groupsHeading": "المجموعات",
    "draftPicker.searchResults": "نتائج البحث",
    "draftPicker.backToGroups": "تغيير المجموعة / رجوع",
    "draftPicker.openGroup": "عرض أصناف مجموعة",
    "draftPicker.itemsUnit": "صنف",
    "draftPicker.groupEmpty": "لا توجد أصناف في هذه المجموعة",
    "draftPicker.loading": "جاري تحميل الدرافت...",
    "draftPicker.empty": "لا توجد أصناف في الدرافت حالياً",
    "draftPicker.noResults": "لا توجد أصناف مطابقة للبحث",
    "draftPicker.referencePrice": "سعر مرجعي",
    "draftPicker.unit": "الوحدة",
    "draftPicker.selected": "المختار",
    "draftPicker.clear": "مسح الاختيار",
    "draftPicker.clearSearch": "مسح البحث",
    "draftPicker.done": "تم",
    "draftPicker.add": "إضافة",
    "draftPicker.increase": "زيادة الكمية",
    "draftPicker.decrease": "إنقاص الكمية",
    "draftPicker.removeItem": "إزالة الصنف",
    "draftPicker.viewToggle": "تبديل طريقة العرض",
    "draftPicker.viewGrid": "عرض شبكة",
    "draftPicker.viewList": "عرض قائمة",
    "draftPicker.gridShort": "شبكة",
    "draftPicker.listShort": "قائمة",
    "draftPicker.brushType": "نوع الفرشاة",
    "draftPicker.brushOther": "توزيع / محدد",
    "draftPicker.brushMixed": "مختلط",
    "draftPicker.quantity": "الكمية",
    "draftPicker.typeUnspecified": "النوع غير محدد",
    "admin.welcome": "مرحباً،",
    "admin.dashboard": "لوحة تحكم المدير",
    "admin.toggleTheme": "تبديل الوضع",
    "admin.orders": "الطلبيات",
    "admin.messages": "رسائل",
    "admin.targets": "الأهداف",
    "admin.stats": "الإحصائيات",
    "admin.reps": "المندوبين",
    "admin.products": "المنتجات",
    "admin.admins": "المديرين",
    "admin.advances": "السلف",
    "admin.draft": "الدرافت",
    // Sales rep bottom nav
    "salesRep.newOrder": "طلب جديد",
    "salesRep.myOrders": "طلباتي",
    "salesRep.customers": "العملاء",
    "salesRep.notifications": "الإشعارات",
  },
  en: {
    "app.title": "triaq-jadid",
    "nav.orders": "My Orders",
    "nav.customers": "Customers",
    "nav.notifications": "Notifications",
    "nav.create": "New Order",
    "nav.admin": "Admin",
    "button.delete": "Delete",
    "button.confirm": "Confirm",
    "button.cancel": "Cancel",
    "button.edit": "Edit",
    "button.add": "Add",
    "button.save": "Save",
    "message.deleteConfirm": "Are you sure you want to permanently delete this order?",
    "message.deleteSuccess": "Order deleted successfully",
    "message.deleteCustomerConfirm": "Are you sure you want to delete this customer?",
    "message.deleteCustomerSuccess": "Customer deleted successfully",
    "message.customerAdded": "Customer added successfully!",
    "message.customerUpdated": "Customer updated successfully!",
    "message.error": "An error occurred",
    "customers.manage": "Manage Customers",
    "customers.pharmacies": "Pharmacies & Customers",
    "customers.addNew": "Add Customer",
    "customers.editTitle": "Edit Customer",
    "customers.addTitle": "Add New Customer",
    "customers.noCustomers": "No customers added",
    "customers.addToStart": "Add your customers to get started",
    "customers.name": "Customer / Pharmacy Name",
    "customers.namePlaceholder": "Example: Al-Shifa Pharmacy",
    "customers.phone": "Phone Number",
    "customers.phonePlaceholder": "07XX XXX XXXX",
    "customers.area": "Area",
    "customers.areaPlaceholder": "Example: Al-Karada, Al-Mansur...",
    "customers.address": "Detailed Address",
    "customers.notes": "Notes",
    "customers.notesPlaceholder": "Additional notes",
    "customers.saveChanges": "Save Changes",
    "customers.createOrder": "Create Order",
    "customers.draftOrder": "Draft Order",
    "customers.searchPlaceholder": "Search customer by name, phone, or address...",
    "customers.noResults": "No customers found",
    loading: "Loading...",
    "createOrderView.title": "Create New Order",
    "createOrderView.description": "Create a new order by adding photos or order text",
    "createOrderView.refresh": "Refresh",
    "createOrderView.selectCustomer": "Select Customer",
    "createOrderView.noCustomers": "No customers - please add customers first",
    "createOrderView.selectCustomerPlaceholder": "Select a customer from the list",
    "createOrderView.writeOrderText": "Order Text",
    "createOrderView.writeOrderTextDescription": "Write a detailed description of your order (optional)",
    "createOrderView.writeOrderTextPlaceholder": "Example: I need 100 boxes of vitamins...",
    "createOrderView.textWritten": "{count} characters written",
    "createOrderView.attachImages": "Attach Images",
    "createOrderView.attachImagesDescription": "Add photos of the requested products",
    "createOrderView.captureImage": "Capture Photo",
    "createOrderView.selectFromGallery": "From Gallery",
    "createOrderView.image": "Image",
    "createOrderView.saveDraft": "Save Draft",
    "createOrderView.sendToManager": "Send to Manager",
    "createOrderView.sending": "Sending...",
    "createOrderView.draftReference": "Draft (Reference)",
    "createOrderView.draftReferenceDescription":
      "Pick items from the draft catalog as an order reference. Final sale and printing are handled in Orders Management.",
    "createOrderView.selectDraft": "Select from Draft",
    "createOrderView.changeDraft": "Edit Draft Selection",
    "createOrderView.noDraftSelected": "No draft items selected yet",
    "createOrderView.draftReferenceBlockTitle": "— Draft Reference —",
    "draftPicker.title": "Select from Draft",
    "draftPicker.description":
      "Assistive reference selection only — final sale and printing are handled in Orders Management.",
    "draftPicker.searchPlaceholder": "Search by item name, code, or group...",
    "draftPicker.allGroups": "All Groups",
    "draftPicker.groupsHeading": "Groups",
    "draftPicker.searchResults": "Search results",
    "draftPicker.backToGroups": "Change group / Back",
    "draftPicker.openGroup": "Open group",
    "draftPicker.itemsUnit": "items",
    "draftPicker.groupEmpty": "No items in this group",
    "draftPicker.loading": "Loading draft catalog...",
    "draftPicker.empty": "No items in the draft catalog yet",
    "draftPicker.noResults": "No matching items",
    "draftPicker.referencePrice": "Reference price",
    "draftPicker.unit": "Unit",
    "draftPicker.selected": "Selected",
    "draftPicker.clear": "Clear selection",
    "draftPicker.clearSearch": "Clear search",
    "draftPicker.done": "Done",
    "draftPicker.add": "Add",
    "draftPicker.increase": "Increase quantity",
    "draftPicker.decrease": "Decrease quantity",
    "draftPicker.removeItem": "Remove item",
    "draftPicker.viewToggle": "Toggle view mode",
    "draftPicker.viewGrid": "Grid view",
    "draftPicker.viewList": "List view",
    "draftPicker.gridShort": "Grid",
    "draftPicker.listShort": "List",
    "draftPicker.brushType": "Brush type",
    "draftPicker.brushOther": "Distribution / Specified",
    "draftPicker.brushMixed": "Mixed",
    "draftPicker.quantity": "Quantity",
    "draftPicker.typeUnspecified": "Type not specified",
    "admin.welcome": "Welcome,",
    "admin.dashboard": "Admin Dashboard",
    "admin.toggleTheme": "Toggle Theme",
    "admin.orders": "Orders",
    "admin.messages": "Messages",
    "admin.targets": "Targets",
    "admin.stats": "Statistics",
    "admin.reps": "Sales Reps",
    "admin.products": "Products",
    "admin.admins": "Admins",
    "admin.advances": "Advances",
    "admin.draft": "Drafts",
    // Sales rep bottom nav
    "salesRep.newOrder": "New Order",
    "salesRep.myOrders": "My Orders",
    "salesRep.customers": "Customers",
    "salesRep.notifications": "Notifications",
  },
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("ar")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem("language") as Language | null
    if (saved && (saved === "ar" || saved === "en")) {
      setLanguageState(saved)
      document.documentElement.lang = saved
      document.documentElement.dir = saved === "ar" ? "rtl" : "ltr"
    }
    setMounted(true)
  }, [])

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem("language", lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"
  }

  const t = (key: string): string => {
    return translations[language][key as keyof (typeof translations)[Language]] || key
  }

  if (!mounted) {
    return <>{children}</>
  }

  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext)
}

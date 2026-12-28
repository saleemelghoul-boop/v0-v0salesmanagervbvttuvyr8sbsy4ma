"use client"

import { useState, useEffect, useTransition } from "react"
import { db, type User } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { MessageSquarePlus, Send, Users, UserIcon, Sparkles, AlertTriangle, Info, Phone, Bell } from "lucide-react"
import { toast } from "sonner"

type MessageType = "motivation" | "warning" | "info"
type RecipientType = "all" | "individual"

interface SalesRep extends User {
  phone?: string
}

export function MessagingHub() {
  const [isPending, startTransition] = useTransition()
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState("")
  const [messageType, setMessageType] = useState<MessageType>("motivation")
  const [recipientType, setRecipientType] = useState<RecipientType>("all")
  const [selectedRepId, setSelectedRepId] = useState<string>("")
  const [salesReps, setSalesReps] = useState<SalesRep[]>([])
  const [sendingIndex, setSendingIndex] = useState<number>(-1)
  const [sendInApp, setSendInApp] = useState(true)
  const [sendWhatsApp, setSendWhatsApp] = useState(false)

  useEffect(() => {
    loadSalesReps()
  }, [])

  const loadSalesReps = async () => {
    try {
      const users = await db.getUsers()
      const reps = users.filter((u) => u.role === "sales_rep" && u.is_active && !isDentalCenterAccount(u))
      setSalesReps(reps as SalesRep[])
    } catch (error) {
      console.error("Error loading sales reps:", error)
    }
  }

  const getWhatsAppLink = (phone: string, text: string) => {
    const cleanPhone = phone.replace(/\D/g, "")
    const encodedMessage = encodeURIComponent(text)
    return `https://wa.me/${cleanPhone}?text=${encodedMessage}`
  }

  const sendMessage = async () => {
    if (!message.trim()) {
      toast.error("الرجاء كتابة رسالة")
      return
    }

    if (recipientType === "individual" && !selectedRepId) {
      toast.error("الرجاء اختيار مندوب")
      return
    }

    if (!sendInApp && !sendWhatsApp) {
      toast.error("الرجاء اختيار طريقة إرسال واحدة على الأقل")
      return
    }

    startTransition(async () => {
      try {
        const typeLabels = {
          motivation: "تحفيز",
          warning: "تنبيه",
          info: "إعلان",
        }

        if (recipientType === "all") {
          if (sendInApp) {
            const broadcastMessage = {
              message: message.trim(),
              message_type: messageType,
              is_active: true,
            }
            await db.addBroadcastMessage(broadcastMessage as any)
          }

          if (sendWhatsApp) {
            const repsWithPhone = salesReps.filter((rep) => (rep as any).phone)
            if (repsWithPhone.length > 0) {
              toast.info(`سيتم فتح ${repsWithPhone.length} محادثة WhatsApp`, {
                description: "اضغط إرسال في كل محادثة",
              })

              for (let i = 0; i < repsWithPhone.length; i++) {
                setSendingIndex(i)
                const rep = repsWithPhone[i]
                const whatsappLink = getWhatsAppLink(
                  (rep as any).phone,
                  `📢 ${typeLabels[messageType]}\n\n${message.trim()}\n\n- إدارة ترياق جديد`,
                )
                window.open(whatsappLink, "_blank")
                if (i < repsWithPhone.length - 1) {
                  await new Promise((resolve) => setTimeout(resolve, 2000))
                }
              }
              setSendingIndex(-1)
            } else {
              toast.warning("لا يوجد مندوبين لديهم أرقام هاتف")
            }
          }

          const methods = []
          if (sendInApp) methods.push("التطبيق")
          if (sendWhatsApp) methods.push("WhatsApp")

          toast.success(`تم إرسال الرسالة لجميع المندوبين عبر ${methods.join(" و ")}`, {
            description: "Salim Alghoul System",
          })
        } else {
          const selectedRep = salesReps.find((rep) => rep.id === selectedRepId)
          if (!selectedRep) {
            toast.error("لم يتم العثور على المندوب")
            return
          }

          if (sendInApp) {
            await db.addNotification({
              user_id: selectedRepId,
              message: message.trim(),
              type: "broadcast",
              is_read: false,
            })
          }

          if (sendWhatsApp && (selectedRep as any).phone) {
            const whatsappLink = getWhatsAppLink(
              (selectedRep as any).phone,
              `📩 رسالة خاصة - ${typeLabels[messageType]}\n\n${message.trim()}\n\n- إدارة ترياق جديد`,
            )
            window.open(whatsappLink, "_blank")
          } else if (sendWhatsApp && !(selectedRep as any).phone) {
            toast.warning("هذا المندوب ليس لديه رقم هاتف مسجل")
          }

          const methods = []
          if (sendInApp) methods.push("التطبيق")
          if (sendWhatsApp && (selectedRep as any).phone) methods.push("WhatsApp")

          toast.success(`تم إرسال الرسالة إلى ${selectedRep.full_name} عبر ${methods.join(" و ")}`, {
            description: "Salim Alghoul System",
          })
        }

        setMessage("")
        setIsOpen(false)
      } catch (error) {
        console.error("Error sending message:", error)
        toast.error("حدث خطأ أثناء إرسال الرسالة")
      }
    })
  }

  const getTypeIcon = (type: MessageType) => {
    switch (type) {
      case "motivation":
        return <Sparkles className="h-4 w-4 text-amber-500" />
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-red-500" />
      case "info":
        return <Info className="h-4 w-4 text-blue-500" />
    }
  }

  const getTypeColor = (type: MessageType) => {
    switch (type) {
      case "motivation":
        return "border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20"
      case "warning":
        return "border-red-200 bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20"
      case "info":
        return "border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20"
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          className="w-full gap-2 border-2 border-dashed border-primary/50 hover:border-primary hover:bg-primary/5 bg-transparent"
        >
          <MessageSquarePlus className="h-5 w-5" />
          إنشاء رسالة جديدة
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-primary" />
            مركز الرسائل
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Recipient Selection */}
          <div className="space-y-2">
            <Label className="text-base font-semibold">المستلم</Label>
            <RadioGroup
              value={recipientType}
              onValueChange={(value) => {
                setRecipientType(value as RecipientType)
                if (value === "all") setSelectedRepId("")
              }}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="all" id="all-reps" />
                <Label htmlFor="all-reps" className="flex items-center gap-2 cursor-pointer">
                  <Users className="h-4 w-4 text-primary" />
                  جميع المندوبين ({salesReps.length})
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="individual" id="individual-rep" />
                <Label htmlFor="individual-rep" className="flex items-center gap-2 cursor-pointer">
                  <UserIcon className="h-4 w-4 text-green-600" />
                  مندوب محدد
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Individual Rep Selection */}
          {recipientType === "individual" && (
            <div className="space-y-2">
              <Label>اختر المندوب</Label>
              <Select value={selectedRepId} onValueChange={setSelectedRepId}>
                <SelectTrigger>
                  <SelectValue placeholder="اختر مندوب..." />
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      <div className="flex items-center gap-2">
                        <UserIcon className="h-4 w-4" />
                        <span>{rep.full_name}</span>
                        {(rep as any).phone && <Phone className="h-3 w-3 text-green-500" />}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-base font-semibold">طريقة الإرسال</Label>
            <div className="flex flex-wrap gap-4 p-3 rounded-lg border bg-muted/30">
              <div className="flex items-center space-x-2 space-x-reverse">
                <Checkbox
                  id="send-in-app"
                  checked={sendInApp}
                  onCheckedChange={(checked) => setSendInApp(checked as boolean)}
                />
                <Label htmlFor="send-in-app" className="flex items-center gap-2 cursor-pointer">
                  <Bell className="h-4 w-4 text-blue-500" />
                  داخل التطبيق
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <Checkbox
                  id="send-whatsapp"
                  checked={sendWhatsApp}
                  onCheckedChange={(checked) => setSendWhatsApp(checked as boolean)}
                />
                <Label htmlFor="send-whatsapp" className="flex items-center gap-2 cursor-pointer">
                  <Phone className="h-4 w-4 text-green-500" />
                  WhatsApp
                </Label>
              </div>
            </div>
          </div>

          {/* Message Type */}
          <div className="space-y-2">
            <Label className="text-base font-semibold">نوع الرسالة</Label>
            <RadioGroup
              value={messageType}
              onValueChange={(value) => setMessageType(value as MessageType)}
              className="flex flex-wrap gap-3"
            >
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="motivation" id="msg-motivation" />
                <Label htmlFor="msg-motivation" className="flex items-center gap-2 cursor-pointer">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  تحفيز
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="info" id="msg-info" />
                <Label htmlFor="msg-info" className="flex items-center gap-2 cursor-pointer">
                  <Info className="h-4 w-4 text-blue-500" />
                  إعلان
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="warning" id="msg-warning" />
                <Label htmlFor="msg-warning" className="flex items-center gap-2 cursor-pointer">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  تنبيه
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Message Text */}
          <div className="space-y-2">
            <Label>نص الرسالة</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="اكتب رسالتك هنا..."
              rows={4}
              className={`resize-none transition-colors ${getTypeColor(messageType)}`}
            />
          </div>

          {/* Preview */}
          {message.trim() && (
            <div className={`p-4 rounded-lg border-2 ${getTypeColor(messageType)}`}>
              <div className="flex items-start gap-3">
                {getTypeIcon(messageType)}
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-1">معاينة الرسالة:</p>
                  <p className="text-sm whitespace-pre-wrap">{message}</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {sendInApp && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                <Bell className="h-4 w-4 text-blue-600" />
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  سيتم حفظ الرسالة وإظهارها للمندوبين داخل التطبيق
                </p>
              </div>
            )}
            {sendWhatsApp && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                <Phone className="h-4 w-4 text-green-600" />
                <p className="text-xs text-green-700 dark:text-green-300">
                  {recipientType === "all"
                    ? "سيتم فتح WhatsApp لكل مندوب لديه رقم هاتف"
                    : "سيتم فتح WhatsApp مباشرة إذا كان للمندوب رقم هاتف"}
                </p>
              </div>
            )}
          </div>

          {/* Send Button */}
          <Button
            onClick={sendMessage}
            disabled={
              isPending ||
              !message.trim() ||
              (recipientType === "individual" && !selectedRepId) ||
              (!sendInApp && !sendWhatsApp)
            }
            className="w-full gap-2"
            size="lg"
          >
            <Send className="h-4 w-4" />
            {isPending
              ? sendingIndex >= 0
                ? `جاري الإرسال (${sendingIndex + 1}/${salesReps.filter((r) => (r as any).phone).length})...`
                : "جاري الإرسال..."
              : recipientType === "all"
                ? "إرسال للجميع"
                : "إرسال"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

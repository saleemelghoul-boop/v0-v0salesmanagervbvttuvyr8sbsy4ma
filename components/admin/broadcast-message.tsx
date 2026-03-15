"use client"

import { useState, useEffect } from "react"
import { db, type BroadcastMessage as BroadcastMessageType } from "@/lib/database"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { MessagingHub } from "./messaging-hub"
import { MessageSquare, Sparkles, AlertTriangle, Info, Clock, X } from "lucide-react"
import { toast } from "sonner"

export function BroadcastMessage() {
  const [messages, setMessages] = useState<BroadcastMessageType[]>([])
  const [greeting, setGreeting] = useState("")
  const [currentTime, setCurrentTime] = useState<Date | null>(null)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
    setCurrentTime(new Date())
    loadMessages()
    updateGreeting()
    const interval = setInterval(() => {
      updateGreeting()
      setCurrentTime(new Date())
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  if (!isMounted) {
    return null
  }

  const updateGreeting = () => {
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 12) {
      setGreeting("صباح الخير")
    } else if (hour >= 12 && hour < 17) {
      setGreeting("مساء الخير")
    } else if (hour >= 17 && hour < 21) {
      setGreeting("مساء النور")
    } else {
      setGreeting("مساء الخير")
    }
  }

  const loadMessages = async () => {
    try {
      const data = await db.getBroadcastMessages()
      // Filter active messages from last 24 hours
      const recentMessages = data.filter((msg) => {
        const messageTime = new Date(msg.created_at).getTime()
        const now = Date.now()
        const hoursDiff = (now - messageTime) / (1000 * 60 * 60)
        return msg.is_active && hoursDiff < 24
      })
      setMessages(recentMessages)
    } catch (error) {
      // Silently handle error
    }
  }

  const deleteMessage = async (id: string) => {
    try {
      await db.deleteBroadcastMessage(id)
      setMessages((prev) => prev.filter((m) => m.id !== id))
      toast.success("تم حذف الرسالة")
    } catch (error) {
      toast.error("حدث خطأ أثناء الحذف")
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "motivation":
        return <Sparkles className="h-5 w-5 text-amber-500" />
      case "warning":
        return <AlertTriangle className="h-5 w-5 text-red-500" />
      case "info":
        return <Info className="h-5 w-5 text-blue-500" />
      default:
        return <MessageSquare className="h-5 w-5" />
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case "motivation":
        return "border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20"
      case "warning":
        return "border-red-200 bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20"
      case "info":
        return "border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20"
      default:
        return ""
    }
  }

  return (
    <Card className="border-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          مركز الرسائل
        </CardTitle>
        <CardDescription>أرسل رسائل للمندوبين عبر التطبيق و WhatsApp</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Time Greeting */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border border-blue-200 dark:border-blue-800">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-500" />
            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">{greeting}</span>
          </div>
          <span className="text-xs text-blue-600 dark:text-blue-400">
            {currentTime.toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>

        {/* Messaging Hub Button */}
        <MessagingHub />

        {/* Recent Messages */}
        {messages.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-muted-foreground">الرسائل الأخيرة (آخر 24 ساعة)</h4>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {messages.map((msg) => (
                <div key={msg.id} className={`p-3 rounded-lg border-2 relative group ${getTypeColor(msg.type)}`}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-1 left-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => deleteMessage(msg.id)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                  <div className="flex items-start gap-2">
                    {getTypeIcon(msg.type)}
                    <div className="flex-1">
                      <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(msg.created_at).toLocaleString("ar-SA")}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

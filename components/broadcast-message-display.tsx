"use client"

import { useMemo, useState, useEffect } from "react"
import { useGlobalBroadcastMessages } from "@/lib/data-cache"
import { Card } from "@/components/ui/card"
import { Clock, Sparkles, AlertTriangle, Info } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export function BroadcastMessageDisplay() {
  const { language } = useLanguage()
  const { messages, isLoading, error } = useGlobalBroadcastMessages()
  const [greeting, setGreeting] = useState("")

  // Get the most recent active message
  const message = useMemo(() => {
    if (!messages || messages.length === 0) return null
    
    const now = Date.now()
    const twentyFourHours = 24 * 60 * 60 * 1000
    
    // Find first active message within 24 hours
    return messages.find((m) => {
      if (!m.is_active) return false
      const messageTime = new Date(m.created_at).getTime()
      return now - messageTime < twentyFourHours
    }) || null
  }, [messages])

  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours()
      if (hour >= 5 && hour < 12) {
        setGreeting(language === "ar" ? "صباح الخير" : "Good Morning")
      } else if (hour >= 12 && hour < 17) {
        setGreeting(language === "ar" ? "مساء الخير" : "Good Afternoon")
      } else if (hour >= 17 && hour < 21) {
        setGreeting(language === "ar" ? "مساء النور" : "Good Evening")
      } else {
        setGreeting(language === "ar" ? "مساء الخير" : "Good Evening")
      }
    }

    updateGreeting()
    const greetingInterval = setInterval(updateGreeting, 3600000)

    return () => clearInterval(greetingInterval)
  }, [language])

  // Don't show anything while loading
  if (isLoading) {
    return null
  }

  // On error, show nothing (don't retry)
  if (error) {
    return null
  }

  // No active message
  if (!message) {
    return (
      <Card className="mb-6 border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 overflow-hidden">
        <div className="flex items-center gap-3 p-4">
          <Clock className="h-6 w-6 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              {language === "ar" ? "الإدارة:" : "Admin:"} {greeting}
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300">
              {language === "ar" ? "لا توجد رسائل جديدة" : "No new messages"}
            </p>
          </div>
        </div>
      </Card>
    )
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
        return <Info className="h-5 w-5 text-blue-500" />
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
        return "border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20"
    }
  }

  return (
    <Card className={`mb-6 border-2 ${getTypeColor(message.type)} overflow-hidden`}>
      <div className="flex items-start gap-4 p-4">
        <div className="flex-shrink-0 mt-1">{getTypeIcon(message.type)}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{greeting}</span>
          </div>
          <p className="font-semibold text-foreground mb-2">
            {language === "ar" ? "رسالة من الإدارة:" : "Message from Admin:"}
          </p>
          <p className="text-sm text-foreground whitespace-pre-wrap">{message.message}</p>
        </div>
      </div>
    </Card>
  )
}

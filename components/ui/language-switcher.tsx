"use client"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/language-context"

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage()

  return (
    <div className="flex items-center gap-1 border border-border rounded-lg p-1 bg-muted/30 hover:bg-muted/50 transition-colors">
      <Button
        variant={language === "ar" ? "default" : "ghost"}
        size="sm"
        onClick={() => setLanguage("ar")}
        className="h-8 px-3 text-xs font-medium rounded-md"
      >
        العربية
      </Button>
      <Button
        variant={language === "en" ? "default" : "ghost"}
        size="sm"
        onClick={() => setLanguage("en")}
        className="h-8 px-3 text-xs font-medium rounded-md"
      >
        English
      </Button>
    </div>
  )
}

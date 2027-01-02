"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import useSWR from "swr"
import { Loader2, MessageCircle, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  createPromoterChatMessage,
  getPromoterChatMessages,
  type PromoterChatMessage,
  type PromoterIdentity,
} from "@/lib/promoter-visits"

const MESSAGE_LIMIT = 1000

function formatMessageTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("ar-IQ", { dateStyle: "short", hour: "numeric", minute: "2-digit" }).format(date)
}

export function PromoterChatRoom({
  identity,
  open,
  onOpenChange,
}: {
  identity: PromoterIdentity
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const endOfMessagesRef = useRef<HTMLLIElement>(null)
  const { data, error, isLoading, mutate } = useSWR<PromoterChatMessage[]>(
    open ? "promoter-internal-chat" : null,
    () => getPromoterChatMessages({ limit: 100 }),
    { refreshInterval: 10000, revalidateOnFocus: true, dedupingInterval: 5000 },
  )
  const messages = data ?? []
  const chronologicalMessages = [...messages].reverse()

  useEffect(() => {
    if (open) endOfMessagesRef.current?.scrollIntoView({ block: "end" })
  }, [open, messages.length])

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return

    setSending(true)
    try {
      const sent = await createPromoterChatMessage(identity, text)
      setDraft("")
      await mutate((current = []) => [sent, ...current].slice(0, 100), { revalidate: false })
    } catch {
      toast.error("تعذر إرسال الرسالة. حاول مرة أخرى.")
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="size-5 text-primary" aria-hidden="true" />
            غرفة الدردشة الداخلية
          </DialogTitle>
          <DialogDescription>محادثة نصية لمندوبي الدعاية الطبية، دون فتح تطبيق خارجي.</DialogDescription>
        </DialogHeader>

        <ol className="flex max-h-[45dvh] min-h-40 flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-muted/30 p-3" aria-label="رسائل غرفة الدردشة">
          {isLoading && messages.length === 0 ? (
            <li className="flex flex-1 items-center justify-center gap-2 py-8 text-sm text-muted-foreground" aria-live="polite">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> جارٍ تحميل الرسائل...
            </li>
          ) : error ? (
            <li className="py-8 text-center text-sm text-destructive" role="alert">تعذر تحميل الرسائل. حاول إعادة فتح الغرفة.</li>
          ) : chronologicalMessages.length === 0 ? (
            <li className="py-8 text-center text-sm text-muted-foreground">لا توجد رسائل بعد. ابدأ المحادثة.</li>
          ) : (
            chronologicalMessages.map((message) => (
              <li key={message.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-semibold">{message.promoterName}</p>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{message.text}</p>
              </li>
            ))
          )}
          <li ref={endOfMessagesRef} aria-hidden="true" />
        </ol>

        <form className="flex flex-col gap-3" onSubmit={sendMessage}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="promoter-chat-message">رسالتك</Label>
            <Textarea
              id="promoter-chat-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value.slice(0, MESSAGE_LIMIT))}
              maxLength={MESSAGE_LIMIT}
              rows={3}
              placeholder="اكتب رسالة للمندوبين..."
              className="resize-y"
              aria-describedby="promoter-chat-counter"
            />
            <p id="promoter-chat-counter" className="text-end text-xs text-muted-foreground">{draft.length}/{MESSAGE_LIMIT}</p>
          </div>
          <Button type="submit" disabled={sending || !draft.trim()} className="w-full">
            {sending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            إرسال الرسالة
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

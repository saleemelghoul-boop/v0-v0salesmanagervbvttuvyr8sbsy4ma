"use client"

import { useMemo } from "react"
import { useLanguage } from "@/lib/language-context"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Customer } from "@/lib/database"
import { Phone, MapPin } from "lucide-react"

interface CustomerSelectDropdownProps {
  customers: Customer[]
  onSelectCustomer: (customer: Customer) => void
  placeholder?: string
  value?: string
  disabled?: boolean
}

export function CustomerSelectDropdown({
  customers,
  onSelectCustomer,
  placeholder,
  value,
  disabled = false,
}: CustomerSelectDropdownProps) {
  const { t, language } = useLanguage()

  // Sort customers by name
  const sortedCustomers = useMemo(() => {
    return [...customers].sort((a, b) =>
      a.name.localeCompare(b.name, language === "ar" ? "ar" : "en")
    )
  }, [customers, language])

  const handleValueChange = (customerId: string) => {
    const selected = customers.find((c) => c.id === customerId)
    if (selected) {
      onSelectCustomer(selected)
    }
  }

  return (
    <Select value={value || ""} onValueChange={handleValueChange} disabled={disabled}>
      <SelectTrigger className="w-full">
        <SelectValue
          placeholder={placeholder || t("customers.selectPlaceholder") || "اختر العميل..."}
        />
      </SelectTrigger>
      <SelectContent>
        {sortedCustomers.length > 0 ? (
          sortedCustomers.map((customer) => (
            <SelectItem key={customer.id} value={customer.id}>
              <div className="flex flex-col">
                <span className="font-medium">{customer.name}</span>
                {customer.phone && (
                  <span className="text-xs text-muted-foreground">{customer.phone}</span>
                )}
              </div>
            </SelectItem>
          ))
        ) : (
          <SelectItem value="__empty__" disabled>
            {t("customers.noCustomers") || "لا توجد عملاء متاحة"}
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  )
}

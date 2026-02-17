"use client"

import type React from "react"
import { useState, useMemo } from "react"
import { useLanguage } from "@/lib/language-context"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import type { Customer } from "@/lib/database"
import { Phone, MapPin, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface CustomerSearchProps {
  customers: Customer[]
  onSelectCustomer: (customer: Customer) => void
  placeholder?: string
  maxResults?: number
}

export function CustomerSearch({
  customers,
  onSelectCustomer,
  placeholder,
  maxResults = 10,
}: CustomerSearchProps) {
  const { t, language } = useLanguage()
  const [searchQuery, setSearchQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)

  // Optimized search using useMemo to prevent unnecessary recalculations
  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) {
      return []
    }

    const query = searchQuery.trim().toLowerCase()
    
    return customers
      .filter((customer) => {
        // Search in name, phone, and address
        const matchesName = customer.name.toLowerCase().includes(query)
        const matchesPhone = customer.phone?.toLowerCase().includes(query)
        const matchesAddress = customer.address?.toLowerCase().includes(query)
        
        return matchesName || matchesPhone || matchesAddress
      })
      .sort((a, b) => {
        // Prioritize name matches at the start
        const aNameStart = a.name.toLowerCase().startsWith(query)
        const bNameStart = b.name.toLowerCase().startsWith(query)
        
        if (aNameStart && !bNameStart) return -1
        if (!aNameStart && bNameStart) return 1
        
        // Then sort alphabetically
        return a.name.localeCompare(b.name, language === "ar" ? "ar" : "en")
      })
      .slice(0, maxResults)
  }, [searchQuery, customers, language, maxResults])

  const handleSelectCustomer = (customer: Customer) => {
    onSelectCustomer(customer)
    setSearchQuery("")
    setIsOpen(false)
  }

  const handleClearSearch = () => {
    setSearchQuery("")
    setIsOpen(false)
  }

  return (
    <div className="relative w-full">
      <div className="relative">
        <Search className={`absolute top-3 h-4 w-4 text-muted-foreground ${language === "ar" ? "right-3" : "left-3"}`} />
        <Input
          type="text"
          placeholder={placeholder || t("customers.searchPlaceholder") || "ابحث عن العميل..."}
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => {
            if (searchQuery.trim()) {
              setIsOpen(true)
            }
          }}
          className={`${language === "ar" ? "pr-10 pl-4 text-right" : "pl-10 pr-4 text-left"}`}
        />
        {searchQuery && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={`absolute top-2 h-8 w-8 p-0 ${language === "ar" ? "left-1" : "right-1"}`}
            onClick={handleClearSearch}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Search Results Dropdown */}
      {isOpen && searchQuery.trim() && (
        <Card className="absolute top-full left-0 right-0 z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border shadow-lg">
          {filteredCustomers.length > 0 ? (
            <CardContent className="p-0">
              <div className="divide-y">
                {filteredCustomers.map((customer) => (
                  <button
                    key={customer.id}
                    onClick={() => handleSelectCustomer(customer)}
                    className={`w-full p-3 text-left hover:bg-accent transition-colors ${language === "ar" ? "text-right" : "text-left"}`}
                  >
                    <div className="space-y-1">
                      <h3 className="font-semibold text-sm">{customer.name}</h3>
                      <div className="flex flex-wrap gap-3">
                        {customer.phone && (
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            {customer.phone}
                          </p>
                        )}
                        {customer.address && (
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            <span className="line-clamp-1">{customer.address}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          ) : (
            <CardContent className="p-4 text-center text-sm text-muted-foreground">
              {t("customers.noResults") || "لم يتم العثور على عملاء"}
            </CardContent>
          )}
        </Card>
      )}

      {/* Click outside handler */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  )
}

"use client"

import type React from "react"
import { useState, useMemo, useRef, useEffect } from "react"
import { useLanguage } from "@/lib/language-context"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import type { Customer } from "@/lib/database"
import { Phone, MapPin, Search, X, TrendingUp } from "lucide-react"
import { Button } from "@/components/ui/button"

interface CustomerSearchProps {
  customers: Customer[]
  onSelectCustomer: (customer: Customer) => void
  placeholder?: string
  maxResults?: number
  autoFocus?: boolean
  showHighlights?: boolean
}

interface ScoredCustomer {
  customer: Customer
  score: number
  matchType: "name" | "phone" | "address"
}

export function CustomerSearch({
  customers,
  onSelectCustomer,
  placeholder,
  maxResults = 10,
  autoFocus = false,
  showHighlights = true,
}: CustomerSearchProps) {
  const { t, language } = useLanguage()
  const [searchQuery, setSearchQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Advanced search algorithm with better relevance scoring
  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) {
      return []
    }

    const query = searchQuery.trim().toLowerCase()
    const queryLength = query.length
    
    // Score and filter customers based on relevance
    const scoredResults: ScoredCustomer[] = customers
      .map((customer) => {
        const nameLC = customer.name.toLowerCase()
        const phoneLC = customer.phone?.toLowerCase() || ""
        const addressLC = customer.address?.toLowerCase() || ""
        
        let score = 0
        let matchType: "name" | "phone" | "address" = "name"

        // Name matching (highest priority)
        if (nameLC.includes(query)) {
          if (nameLC.startsWith(query)) {
            score += 100 // Exact start match
          } else {
            const index = nameLC.indexOf(query)
            score += Math.max(0, 50 - index) // Higher score for earlier matches
          }
          matchType = "name"
        }

        // Phone matching
        if (phoneLC.includes(query)) {
          score += 40
          matchType = "phone"
        }

        // Address matching
        if (addressLC.includes(query)) {
          score += 20
          matchType = "address"
        }

        return { customer, score, matchType }
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults)

    return scoredResults
  }, [searchQuery, customers, maxResults])

  const handleSelectCustomer = (customer: Customer) => {
    onSelectCustomer(customer)
    setSearchQuery("")
    setIsOpen(false)
  }

  const handleClearSearch = () => {
    setSearchQuery("")
    setIsOpen(false)
  }

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  // Auto-focus if requested
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus()
    }
  }, [autoFocus])

  return (
    <div className="relative w-full">
      <div className="relative">
        <Search className={`absolute top-3 h-4 w-4 text-muted-foreground ${language === "ar" ? "right-3" : "left-3"}`} />
        <Input
          ref={inputRef}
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
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsOpen(false)
            }
          }}
          className={`${language === "ar" ? "pr-10 pl-4 text-right" : "pl-10 pr-4 text-left"} transition-all`}
          autoComplete="off"
        />
        {searchQuery && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={`absolute top-2 h-8 w-8 p-0 ${language === "ar" ? "left-1" : "right-1"}`}
            onClick={handleClearSearch}
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Search Results Dropdown */}
      {isOpen && searchQuery.trim() && (
        <Card
          ref={dropdownRef}
          className="absolute top-full left-0 right-0 z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border shadow-lg"
        >
          {filteredCustomers.length > 0 ? (
            <CardContent className="p-0">
              <div className="divide-y">
                {filteredCustomers.map((result) => (
                  <button
                    key={result.customer.id}
                    onClick={() => handleSelectCustomer(result.customer)}
                    className={`w-full p-3 text-left hover:bg-accent transition-colors focus:outline-none focus:bg-accent ${language === "ar" ? "text-right" : "text-left"}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-sm">{result.customer.name}</h3>
                        {showHighlights && (
                          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">
                            {result.matchType === "name" && "الاسم"}
                            {result.matchType === "phone" && "الهاتف"}
                            {result.matchType === "address" && "العنوان"}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {result.customer.phone && (
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3 flex-shrink-0" />
                            {result.customer.phone}
                          </p>
                        )}
                        {result.customer.address && (
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            <span className="line-clamp-1">{result.customer.address}</span>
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
              <div className="space-y-2">
                <Search className="mx-auto h-8 w-8 text-muted-foreground/50" />
                <p>{t("customers.noResults") || "لم يتم العثور على عملاء"}</p>
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* Click outside handler overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  )
}

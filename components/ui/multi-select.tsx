"use client"

import * as React from "react"
import { CheckIcon, ChevronsUpDownIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface MultiSelectOption {
  label: string
  value: string | number
}

interface MultiSelectProps {
  options: MultiSelectOption[]
  value: Array<string | number>
  onChange: (value: Array<string | number>) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  className?: string
  disabled?: boolean
  maxBadgeCount?: number
}

/**
 * Multi-select searchable dropdown.
 * Trigger: tombol dengan badge jumlah pilihan + daftar nama kelas.
 * Popover: search + list item dengan checkbox visual.
 */
export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "Pilih opsi...",
  searchPlaceholder = "Cari...",
  emptyMessage = "Tidak ada hasil.",
  className,
  disabled,
  maxBadgeCount = 3,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false)

  // Coerce ke string supaya perbandingan aman (number vs string).
  const valueSet = React.useMemo(
    () => new Set(value.map((v) => String(v))),
    [value]
  )

  const selectedOptions = React.useMemo(
    () => options.filter((o) => valueSet.has(String(o.value))),
    [options, valueSet]
  )

  function toggle(val: string | number) {
    const key = String(val)
    if (valueSet.has(key)) {
      onChange(value.filter((v) => String(v) !== key))
    } else {
      onChange([...value, val])
    }
  }

  function removeOne(val: string | number) {
    onChange(value.filter((v) => String(v) !== String(val)))
  }

  const visibleBadges = selectedOptions.slice(0, maxBadgeCount)
  const hiddenCount = selectedOptions.length - visibleBadges.length

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-auto min-h-9 w-full justify-between px-3 py-1.5 font-normal",
            className
          )}
        >
          <div className="flex flex-1 flex-wrap items-center gap-1 text-left">
            {selectedOptions.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <>
                {visibleBadges.map((o) => (
                  <Badge
                    key={String(o.value)}
                    variant="secondary"
                    className="gap-1 pr-1 font-normal"
                  >
                    {o.label}
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={`Hapus ${o.label}`}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        removeOne(o.value)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          e.stopPropagation()
                          removeOne(o.value)
                        }
                      }}
                      className="ml-0.5 flex size-3.5 cursor-pointer items-center justify-center rounded-sm opacity-70 hover:opacity-100"
                    >
                      <XIcon className="size-3" />
                    </span>
                  </Badge>
                ))}
                {hiddenCount > 0 ? (
                  <Badge variant="outline" className="font-normal">
                    +{hiddenCount} lagi
                  </Badge>
                ) : null}
              </>
            )}
          </div>
          <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const isSelected = valueSet.has(String(o.value))
                return (
                  <CommandItem
                    key={String(o.value)}
                    value={o.label}
                    onSelect={() => toggle(o.value)}
                    data-checked={isSelected}
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded-sm border",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input"
                      )}
                    >
                      {isSelected ? <CheckIcon className="size-3" /> : null}
                    </span>
                    <span className="truncate">{o.label}</span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

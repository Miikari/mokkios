import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, parseISO, differenceInDays } from "date-fns"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(dateStr: string) {
  return format(parseISO(dateStr), "MMM d, yyyy")
}

export function formatDateShort(dateStr: string) {
  return format(parseISO(dateStr), "MMM d")
}

export function nightCount(checkIn: string, checkOut: string) {
  return differenceInDays(parseISO(checkOut), parseISO(checkIn))
}

/** Generate a random 6-character booking code, e.g. "X4K9PZ" */
export function generateBookingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  return Array.from({ length: 6 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("")
}

/** Build the guest check-in URL for a booking code */
export function guestCheckinUrl(slug: string, code: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? ""
  return `${base}/c/${slug}?code=${code}`
}

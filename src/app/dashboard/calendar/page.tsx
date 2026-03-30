"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { formatDate, formatDateShort, nightCount, generateBookingCode, guestCheckinUrl } from "@/lib/utils"
import { ChevronLeft, ChevronRight, Plus, X, Copy } from "lucide-react"
import type { Reservation } from "@/types"
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isSameDay, parseISO, isWithinInterval
} from "date-fns"

export default function CalendarPage() {
  const supabase = createClient()
  const { activeCottage: cottage } = useCottage()
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selected, setSelected] = useState<Reservation | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [copied, setCopied] = useState(false)

  // New reservation form state
  const [form, setForm] = useState({
    guest_name: "", guest_email: "", check_in: "", check_out: "", notes: ""
  })

  useEffect(() => {
    if (!cottage) return
    async function load() {
      const { data: r } = await supabase
        .from("reservations")
        .select("*")
        .eq("cottage_id", cottage!.id)
        .neq("status", "cancelled")
        .order("check_in")
      setReservations(r ?? [])
    }
    load()
  }, [cottage?.id])

  const days = eachDayOfInterval({ start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) })
  const startPad = (getDay(days[0]) + 6) % 7 // Mon-start offset

  function reservationForDay(day: Date) {
    return reservations.find(r =>
      isWithinInterval(day, { start: parseISO(r.check_in), end: parseISO(r.check_out) })
    )
  }

  async function handleAddReservation(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage) return
    const code = generateBookingCode()
    const { data, error } = await supabase.from("reservations").insert({
      cottage_id: cottage.id,
      ...form,
      status: "confirmed",
      booking_code: code,
    }).select().single()
    if (!error && data) {
      setReservations(prev => [...prev, data])
      setShowAdd(false)
      setForm({ guest_name: "", guest_email: "", check_in: "", check_out: "", notes: "" })
      setSelected(data)
    }
  }

  async function handleCancel(id: string) {
    await supabase.from("reservations").update({ status: "cancelled" }).eq("id", id)
    setReservations(prev => prev.filter(r => r.id !== id))
    setSelected(null)
  }

  function copyLink(r: Reservation) {
    if (!cottage) return
    navigator.clipboard.writeText(guestCheckinUrl(cottage.slug, r.booking_code))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Calendar</h1>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-1.5">
          <Plus size={14} /> Add reservation
        </button>
      </div>

      <div className="card">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setCurrentMonth(m => new Date(m.getFullYear(), m.getMonth() - 1))}
            className="p-1.5 rounded-lg hover:bg-stone-100">
            <ChevronLeft size={16} />
          </button>
          <span className="font-medium text-stone-900">{format(currentMonth, "MMMM yyyy")}</span>
          <button onClick={() => setCurrentMonth(m => new Date(m.getFullYear(), m.getMonth() + 1))}
            className="p-1.5 rounded-lg hover:bg-stone-100">
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(d => (
            <div key={d} className="text-center text-xs text-stone-400 py-1 font-medium">{d}</div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {Array(startPad).fill(null).map((_, i) => <div key={`pad-${i}`} />)}
          {days.map(day => {
            const res = reservationForDay(day)
            const isToday = isSameDay(day, new Date())
            return (
              <button
                key={day.toISOString()}
                onClick={() => res && setSelected(res)}
                className={`
                  aspect-square flex items-center justify-center text-sm rounded-lg transition-colors
                  ${res ? "bg-forest-600 text-white font-medium hover:bg-forest-800" : "hover:bg-stone-100 text-stone-700"}
                  ${isToday && !res ? "ring-1 ring-forest-400" : ""}
                `}
              >
                {format(day, "d")}
              </button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex gap-4 mt-4 pt-4 border-t border-stone-100">
          <div className="flex items-center gap-1.5 text-xs text-stone-500">
            <div className="w-3 h-3 rounded bg-forest-600" /> Booked
          </div>
          <div className="flex items-center gap-1.5 text-xs text-stone-500">
            <div className="w-3 h-3 rounded bg-stone-100 ring-1 ring-forest-400" /> Today
          </div>
        </div>
      </div>

      {/* Reservation detail panel */}
      {selected && (
        <div className="card mt-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="font-medium text-stone-900">{selected.guest_name}</h2>
              <p className="text-sm text-stone-500">{selected.guest_email}</p>
            </div>
            <button onClick={() => setSelected(null)} className="text-stone-400 hover:text-stone-600">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <p className="text-xs text-stone-400 mb-0.5">Check-in</p>
              <p className="text-sm font-medium">{formatDate(selected.check_in)}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400 mb-0.5">Check-out</p>
              <p className="text-sm font-medium">{formatDate(selected.check_out)}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400 mb-0.5">Duration</p>
              <p className="text-sm font-medium">{nightCount(selected.check_in, selected.check_out)} nights</p>
            </div>
          </div>
          <div className="flex items-center gap-2 p-3 bg-stone-50 rounded-lg mb-4">
            <span className="text-xs text-stone-500">Booking code:</span>
            <span className="font-mono font-semibold text-stone-900 tracking-widest">{selected.booking_code}</span>
            <button onClick={() => copyLink(selected)} className="ml-auto flex items-center gap-1 text-xs text-forest-600 hover:underline">
              <Copy size={12} /> {copied ? "Copied!" : "Copy guest link"}
            </button>
          </div>
          {selected.notes && <p className="text-sm text-stone-500 mb-4">{selected.notes}</p>}
          <button
            onClick={() => handleCancel(selected.id)}
            className="text-xs text-red-500 hover:text-red-700"
          >
            Cancel reservation
          </button>
        </div>
      )}

      {/* Add reservation modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-semibold text-stone-900">New reservation</h2>
              <button onClick={() => setShowAdd(false)}><X size={16} className="text-stone-400" /></button>
            </div>
            <form onSubmit={handleAddReservation} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Guest name</label>
                <input className="input" required value={form.guest_name}
                  onChange={e => setForm(f => ({ ...f, guest_name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Guest email</label>
                <input className="input" type="email" required value={form.guest_email}
                  onChange={e => setForm(f => ({ ...f, guest_email: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Check-in</label>
                  <input className="input" type="date" required value={form.check_in}
                    onChange={e => setForm(f => ({ ...f, check_in: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Check-out</label>
                  <input className="input" type="date" required value={form.check_out}
                    onChange={e => setForm(f => ({ ...f, check_out: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Notes (optional)</label>
                <textarea className="input resize-none" rows={2} value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn-primary flex-1">Add reservation</button>
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

"use client"

import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { formatDateShort } from "@/lib/utils"
import {
  MapPin, Heart, X, CheckSquare, Square, ClipboardList,
  AlertTriangle, MessageSquare, BookOpen, Home,
  ChevronRight, Wind, Droplets, Thermometer, Send
} from "lucide-react"
import type { Cottage, CottageTip, Reservation, ChecklistTemplate } from "@/types"
import DefectSubmitModal from "@/components/DefectSubmitModal"
import RatingForm from "@/components/RatingForm"

type Tab = "home" | "tasks" | "guides" | "chat"

interface WeatherHour {
  time: string
  temp: number
  weathercode: number
  windspeed: number
  precipitation: number
}

interface Props {
  cottage: Cottage
  tips: CottageTip[]
  checkinTemplates: ChecklistTemplate[]
  checkoutTemplates: ChecklistTemplate[]
  reservations: Pick<Reservation, "check_in" | "check_out" | "status">[]
  initialReservation: Reservation | null
  bookingCode: string | null
}

// Open-Meteo WMO weather code → label + emoji
function weatherLabel(code: number): { label: string; emoji: string } {
  if (code === 0) return { label: "Clear sky", emoji: "☀️" }
  if (code <= 2) return { label: "Partly cloudy", emoji: "⛅" }
  if (code === 3) return { label: "Overcast", emoji: "☁️" }
  if (code <= 49) return { label: "Foggy", emoji: "🌫️" }
  if (code <= 59) return { label: "Drizzle", emoji: "🌦️" }
  if (code <= 69) return { label: "Rain", emoji: "🌧️" }
  if (code <= 79) return { label: "Snow", emoji: "❄️" }
  if (code <= 84) return { label: "Rain showers", emoji: "🌧️" }
  if (code <= 94) return { label: "Thunderstorm", emoji: "⛈️" }
  return { label: "Stormy", emoji: "🌩️" }
}

function nightsLeft(checkOut: string): number {
  const out = new Date(checkOut)
  const now = new Date()
  out.setHours(12, 0, 0, 0)
  now.setHours(0, 0, 0, 0)
  return Math.max(0, Math.ceil((out.getTime() - now.getTime()) / 86400000))
}

export default function GuestCheckinFlow({
  cottage, tips, checkinTemplates, checkoutTemplates,
  reservations, initialReservation, bookingCode
}: Props) {
  const supabase = createClient()

  // ── Auth/checkin state ────────────────────────────────────────────────────
  const [screen, setScreen] = useState<"landing" | "checkin" | "home">(
    bookingCode ? "checkin" : "landing"
  )
  const [reservation, setReservation] = useState<Reservation | null>(initialReservation)
  const [code, setCode] = useState(bookingCode ?? "")
  const [email, setEmail] = useState("")
  const [codeError, setCodeError] = useState("")

  // ── Home state ────────────────────────────────────────────────────────────
  const [tab, setTab] = useState<Tab>("home")
  const [isFavorited, setIsFavorited] = useState(false)
  const [notification, setNotification] = useState<string | null>(
    "Welcome! Your check-in is confirmed. The owner has been notified."
  )
  const [showReport, setShowReport] = useState(false)

  // ── Weather ───────────────────────────────────────────────────────────────
  const [weather, setWeather] = useState<WeatherHour[] | null>(null)
  const [weatherExpanded, setWeatherExpanded] = useState(false)
  const [weatherLoading, setWeatherLoading] = useState(false)

  // ── Checklists ────────────────────────────────────────────────────────────
  const [checkinDone, setCheckinDone] = useState<Set<string>>(new Set())
  const [checkoutDone, setCheckoutDone] = useState<Set<string>>(new Set())
  const [confirmingList, setConfirmingList] = useState<"checkin" | "checkout" | null>(null)
  const [confirmedLists, setConfirmedLists] = useState<Set<"checkin" | "checkout">>(new Set())
  const [confirmLoading, setConfirmLoading] = useState(false)

  // ── Chat ──────────────────────────────────────────────────────────────────
  const [chatMessages, setChatMessages] = useState([
    { from: "owner", text: `Welcome to ${cottage.name}! Let me know if you need anything 👋` }
  ])
  const [chatInput, setChatInput] = useState("")
  const chatEndRef = useRef<HTMLDivElement>(null)

  // ── Load weather on home screen ───────────────────────────────────────────
  useEffect(() => {
    if (screen !== "home" || !cottage.latitude || !cottage.longitude) return
    async function fetchWeather() {
      setWeatherLoading(true)
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${cottage.latitude}&longitude=${cottage.longitude}&hourly=temperature_2m,precipitation,weathercode,windspeed_10m&forecast_days=3&timezone=auto`
        const res = await fetch(url)
        const json = await res.json()
        const now = new Date()
        const isNight = now.getHours() >= 21 || now.getHours() < 6

        // Show today's remaining hours, or tomorrow's hours if nighttime
        const targetDate = new Date(now)
        if (isNight) targetDate.setDate(targetDate.getDate() + 1)
        const dateStr = targetDate.toISOString().split("T")[0]

        const hours: WeatherHour[] = json.hourly.time
          .map((t: string, i: number) => ({
            time: t,
            temp: Math.round(json.hourly.temperature_2m[i]),
            weathercode: json.hourly.weathercode[i],
            windspeed: Math.round(json.hourly.windspeed_10m[i]),
            precipitation: json.hourly.precipitation[i],
          }))
          .filter((h: WeatherHour) => {
            if (!h.time.startsWith(dateStr)) return false
            if (!isNight && new Date(h.time) < now) return false
            return true
          })
          .slice(0, 8)

        setWeather(hours)
      } catch {
        setWeather(null)
      }
      setWeatherLoading(false)
    }
    fetchWeather()
  }, [screen, cottage.latitude, cottage.longitude])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatMessages, tab])

  // ── Checkin handler ───────────────────────────────────────────────────────
  async function handleCheckin(e: React.FormEvent) {
    e.preventDefault()
    setCodeError("")
    const { data: res } = await supabase
      .from("reservations").select("*")
      .eq("cottage_id", cottage.id)
      .eq("booking_code", code.toUpperCase())
      .single()
    if (!res) { setCodeError("Code not found. Double-check and try again."); return }
    await supabase.from("reservations").update({ status: "checked_in" }).eq("id", res.id)
    await supabase.from("notifications").insert({
      user_id: cottage.owner_id,
      title: `${res.guest_name} checked in`,
      body: `${res.guest_name} just checked into ${cottage.name}.`,
      type: "checkin", reservation_id: res.id,
    })
    setReservation(res)
    setScreen("home")
  }

  // ── Checklist handlers ────────────────────────────────────────────────────
  function toggleCheckin(id: string) {
    setCheckinDone(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  }
  function toggleCheckout(id: string) {
    setCheckoutDone(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  async function confirmList(listType: "checkin" | "checkout") {
    if (!reservation) return
    setConfirmLoading(true)
    const doneSet = listType === "checkin" ? checkinDone : checkoutDone
    const templates = listType === "checkin" ? checkinTemplates : checkoutTemplates
    await supabase.from("checklist_completions").upsert({
      reservation_id: reservation.id, list_type: listType,
      completed_count: doneSet.size, total_count: templates.length,
    }, { onConflict: "reservation_id,list_type" })
    const skipped = templates.length - doneSet.size
    await supabase.from("notifications").insert({
      user_id: cottage.owner_id,
      title: `${listType === "checkin" ? "Check-in" : "Check-out"} tasks confirmed — ${cottage.name}`,
      body: skipped === 0
        ? `${reservation.guest_name} completed all ${templates.length} tasks.`
        : `${reservation.guest_name} completed ${doneSet.size}/${templates.length} tasks (${skipped} skipped).`,
      type: "task_done", reservation_id: reservation.id,
    })
    setConfirmedLists(p => new Set([...p, listType]))
    setConfirmingList(null)
    setConfirmLoading(false)
  }

  // ── Chat ──────────────────────────────────────────────────────────────────
  function sendChat(e: React.FormEvent) {
    e.preventDefault()
    if (!chatInput.trim()) return
    setChatMessages(p => [...p, { from: "guest", text: chatInput }])
    setChatInput("")
    setTimeout(() => {
      setChatMessages(p => [...p, { from: "owner", text: "Got it! I'll get back to you shortly." }])
    }, 900)
  }

  // ── Derived data ──────────────────────────────────────────────────────────
  const importantTips = tips.filter(t => t.category === "important")
  const guideTips = tips.filter(t => t.category === "info" || t.category === "important")
  const activities = tips.filter(t => t.category === "activity")

  const cottageActivities: { label: string; km?: number | null }[] = [
    cottage.has_sauna && { label: "Sauna on site" },
    cottage.has_hot_tub && { label: "Hot tub" },
    cottage.has_pier && { label: "Pier & swimming" },
    cottage.has_grill && { label: `Grill (${cottage.grill_type ?? "available"})` },
    cottage.has_campfire_place && { label: "Campfire place" },
    cottage.activity_skiing && { label: "Cross-country skiing", km: cottage.activity_skiing_km },
    cottage.activity_downhill && { label: "Downhill skiing", km: cottage.activity_downhill_km },
    cottage.activity_fishing && { label: "Fishing", km: cottage.activity_fishing_km },
    cottage.activity_swimming && { label: "Swimming", km: cottage.activity_swimming_km },
    cottage.activity_tennis && { label: "Tennis", km: cottage.activity_tennis_km },
    cottage.activity_golf && { label: "Golf", km: cottage.activity_golf_km },
  ].filter(Boolean) as { label: string; km?: number | null }[]

  const isNight = new Date().getHours() >= 21 || new Date().getHours() < 6
  const nowHour = weather?.[0]
  const weatherSummary = nowHour ? weatherLabel(nowHour.weathercode) : null

  // ─── Screens ───────────────────────────────────────────────────────────────

  if (screen === "landing") {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-4">
          <div className="bg-forest-600 rounded-2xl p-6 text-white">
            <p className="text-sm text-forest-100 mb-1">Welcome to</p>
            <h1 className="text-2xl font-semibold">{cottage.name}</h1>
            {cottage.description && <p className="text-sm text-forest-100 mt-1">{cottage.description}</p>}
            {cottage.address && (
              <div className="flex items-center gap-1.5 mt-3 text-forest-100 text-sm">
                <MapPin size={13} />
                <a href={`https://maps.google.com/?q=${encodeURIComponent(cottage.address)}`}
                  target="_blank" className="hover:text-white underline">{cottage.address}</a>
              </div>
            )}
          </div>
          <button onClick={() => setScreen("checkin")} className="btn-primary w-full py-3 text-base">
            Check in with booking code
          </button>
          {reservations.length > 0 && (
            <div className="card">
              <p className="text-xs font-medium text-stone-500 mb-3 uppercase tracking-wide">Availability</p>
              <div className="space-y-2">
                {reservations.slice(0, 4).map((r, i) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                    <span className="text-stone-600">{formatDateShort(r.check_in)} – {formatDateShort(r.check_out)}</span>
                    <span className="badge-taken">Taken</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (screen === "checkin") {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="text-4xl mb-2">🏡</div>
            <h1 className="text-xl font-semibold">{cottage.name}</h1>
            <p className="text-sm text-stone-500 mt-0.5">Enter your booking code to check in</p>
          </div>
          <form onSubmit={handleCheckin} className="card space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Booking code</label>
              <input
                className="input font-mono uppercase tracking-widest text-center text-2xl py-3"
                value={code} onChange={e => setCode(e.target.value.toUpperCase())}
                placeholder="X4K9PZ" maxLength={6} required autoFocus
              />
              {codeError && <p className="text-xs text-red-500 mt-1 text-center">{codeError}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Your email (optional)</label>
              <input className="input" type="email" value={email}
                onChange={e => setEmail(e.target.value)} placeholder="you@email.com" />
            </div>
            <button type="submit" className="btn-primary w-full py-3">Check in</button>
          </form>
          <p className="text-center text-xs text-stone-400 mt-3">Code is in your booking confirmation email.</p>
        </div>
      </div>
    )
  }

  // ─── Home screen ──────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col max-w-lg mx-auto relative">

      {/* Confirm popup */}
      {confirmingList && (
        <div className="fixed inset-0 bg-black/40 flex items-end justify-center z-50 p-4 pb-8">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <div className="text-center mb-4">
              <div className="text-3xl mb-2">{confirmingList === "checkin" ? "🏡" : "👋"}</div>
              <h2 className="font-semibold text-stone-900">
                Confirm {confirmingList === "checkin" ? "check-in" : "check-out"} tasks
              </h2>
              {(() => {
                const doneSet = confirmingList === "checkin" ? checkinDone : checkoutDone
                const templates = confirmingList === "checkin" ? checkinTemplates : checkoutTemplates
                const skipped = templates.length - doneSet.size
                return skipped > 0 ? (
                  <div className="mt-3">
                    <p className="text-sm text-stone-500 mb-2">{skipped} task{skipped > 1 ? "s" : ""} not checked:</p>
                    <div className="bg-amber-50 rounded-xl p-3 space-y-1 text-left">
                      {templates.filter(t => !doneSet.has(t.id)).map(t => (
                        <div key={t.id} className="flex items-center gap-2 text-xs text-amber-700">
                          <span className="w-1 h-1 rounded-full bg-amber-400 shrink-0" />
                          {t.title}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-stone-500 mt-1">All tasks completed! 🎉</p>
                )
              })()}
            </div>
            <div className="space-y-2">
              <button onClick={() => confirmList(confirmingList)} disabled={confirmLoading}
                className="btn-primary w-full py-3">
                {confirmLoading ? "Confirming…" : "Confirm & notify owner"}
              </button>
              <button onClick={() => setConfirmingList(null)} className="btn-secondary w-full">Go back</button>
            </div>
          </div>
        </div>
      )}

      {showReport && (
        <DefectSubmitModal cottageId={cottage.id} reservationId={reservation?.id ?? null}
          submittedBy={null} onClose={() => setShowReport(false)} />
      )}

      {/* Dismissable notification banner */}
      {notification && (
        <div className="bg-forest-600 text-white px-4 py-3 flex items-center gap-3 text-sm">
          <span className="flex-1">{notification}</span>
          <button onClick={() => setNotification(null)} className="shrink-0 opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Tab content */}
      <div className="flex-1 overflow-auto pb-24">

        {/* ── HOME TAB ── */}
        {tab === "home" && (
          <div className="p-4 space-y-4">

            {/* Welcome hero */}
            <div className="bg-forest-600 rounded-2xl p-5 text-white">
              <p className="text-forest-100 text-sm">
                {new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening"} 👋
              </p>
              <h1 className="text-xl font-semibold mt-1">
                {reservation ? `Welcome, ${reservation.guest_name.split(" ")[0]}!` : `Welcome to ${cottage.name}!`}
              </h1>
              <div className="flex items-center gap-3 mt-3 pt-3 border-t border-forest-800/40">
                <div className="flex-1">
                  <p className="text-xs text-forest-100">Checked in to</p>
                  <p className="text-sm font-medium">{cottage.name}</p>
                </div>
                {reservation && (
                  <div className="text-right shrink-0">
                    <p className="text-xs text-forest-100">Checking out</p>
                    <p className="text-sm font-medium">{formatDateShort(reservation.check_out)}</p>
                    <p className="text-xs text-forest-100 mt-0.5">
                      {nightsLeft(reservation.check_out)} night{nightsLeft(reservation.check_out) !== 1 ? "s" : ""} left
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Checkin prompt — if tasks exist and not yet confirmed */}
            {checkinTemplates.length > 0 && !confirmedLists.has("checkin") && (
              <div className="card border-l-2 border-forest-400">
                <p className="text-sm font-semibold text-stone-900 mb-0.5">First things first 👇</p>
                <p className="text-xs text-stone-500 mb-3">A few things to do when you arrive</p>
                <div className="space-y-1.5 mb-3">
                  {checkinTemplates.slice(0, 3).map(item => (
                    <button key={item.id} onClick={() => { toggleCheckin(item.id); setTab("tasks") }}
                      className="flex items-center gap-2.5 w-full text-left">
                      {checkinDone.has(item.id)
                        ? <CheckSquare size={15} className="text-forest-600 shrink-0" />
                        : <Square size={15} className="text-stone-300 shrink-0" />}
                      <span className={`text-sm ${checkinDone.has(item.id) ? "line-through text-stone-400" : "text-stone-700"}`}>
                        {item.title}
                      </span>
                    </button>
                  ))}
                  {checkinTemplates.length > 3 && (
                    <button onClick={() => setTab("tasks")} className="text-xs text-forest-600 pl-6 hover:underline">
                      +{checkinTemplates.length - 3} more tasks →
                    </button>
                  )}
                </div>
                <button onClick={() => setTab("tasks")} className="text-xs text-forest-600 font-medium hover:underline flex items-center gap-1">
                  View full checklist <ChevronRight size={12} />
                </button>
              </div>
            )}

            {/* Weather widget */}
            {cottage.latitude && cottage.longitude && (
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-xs text-stone-400 uppercase tracking-wide font-medium mb-0.5">
                      {isNight ? "Tomorrow's weather" : "Today's weather"}
                    </p>
                    {weatherSummary && (
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{weatherSummary.emoji}</span>
                        <div>
                          <p className="text-sm font-medium text-stone-900">{weatherSummary.label}</p>
                          {nowHour && (
                            <p className="text-xs text-stone-400">{nowHour.temp}°C · {nowHour.windspeed} km/h wind</p>
                          )}
                        </div>
                      </div>
                    )}
                    {weatherLoading && <p className="text-xs text-stone-400">Loading weather…</p>}
                    {!weatherLoading && !weather && !weatherSummary && (
                      <p className="text-xs text-stone-400">Weather unavailable</p>
                    )}
                  </div>
                  {weather && weather.length > 0 && (
                    <button onClick={() => setWeatherExpanded(e => !e)}
                      className="text-xs text-forest-600 hover:underline shrink-0 ml-2">
                      {weatherExpanded ? "Less" : "Full forecast"}
                    </button>
                  )}
                </div>

                {weatherExpanded && weather && (
                  <div className="border-t border-stone-100 pt-3 grid grid-cols-4 gap-2">
                    {weather.map((h, i) => {
                      const w = weatherLabel(h.weathercode)
                      const time = new Date(h.time)
                      return (
                        <div key={i} className="text-center">
                          <p className="text-xs text-stone-400">{time.getHours()}:00</p>
                          <p className="text-lg my-0.5">{w.emoji}</p>
                          <p className="text-sm font-medium text-stone-800">{h.temp}°</p>
                          {h.precipitation > 0 && (
                            <p className="text-xs text-blue-500">{h.precipitation}mm</p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Activities */}
            {(cottageActivities.length > 0 || activities.length > 0) && (
              <div>
                <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide px-1 mb-2">What to do</p>
                <div className="space-y-2">
                  {/* Cottage attributes */}
                  {cottageActivities.length > 0 && (
                    <div className="card">
                      <p className="text-xs font-medium text-stone-500 mb-2">At the cottage</p>
                      <div className="flex flex-wrap gap-2">
                        {cottageActivities.map((a, i) => (
                          <span key={i} className="text-xs bg-forest-50 text-forest-700 px-2.5 py-1 rounded-full">
                            {a.label}{a.km ? ` · ${a.km} km` : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Owner-added activities */}
                  {activities.map(a => (
                    <div key={a.id} className="card flex items-center gap-3">
                      <span className="text-xl shrink-0">🎯</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-stone-900">{a.title}</p>
                        {a.description && <p className="text-xs text-stone-500 mt-0.5">{a.description}</p>}
                      </div>
                    </div>
                  ))}

                  {/* Restaurants */}
                  {cottage.address && (
                    <a
                      href={`https://www.google.com/maps/search/restaurants/@${cottage.latitude ?? ""},${cottage.longitude ?? ""},14z`}
                      target="_blank"
                      className="card flex items-center gap-3 hover:border-stone-300 transition-colors"
                    >
                      <span className="text-xl shrink-0">🍽️</span>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-stone-900">Hungry? Find restaurants</p>
                        <p className="text-xs text-stone-400">Open in Google Maps</p>
                      </div>
                      <ChevronRight size={14} className="text-stone-300 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Report button */}
            <button onClick={() => setShowReport(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm text-stone-400 border border-dashed border-stone-200 hover:bg-stone-100 transition-colors">
              <AlertTriangle size={14} />
              Report a defect or suggestion
            </button>

            {/* Rating (after checkout confirmed) */}
            {reservation && confirmedLists.has("checkout") && (
              <RatingForm cottageId={cottage.id} reservationId={reservation.id}
                guestName={reservation.guest_name} onDone={() => {}} />
            )}
          </div>
        )}

        {/* ── TASKS TAB ── */}
        {tab === "tasks" && (
          <div className="p-4 space-y-4">
            <ChecklistSection listType="checkin" label="Check-in tasks"
              accentClass="text-forest-600" borderClass="border-forest-200"
              templates={checkinTemplates} doneSet={checkinDone}
              onToggle={toggleCheckin} confirmed={confirmedLists.has("checkin")}
              onConfirm={() => setConfirmingList("checkin")} />
            <ChecklistSection listType="checkout" label="Check-out tasks"
              accentClass="text-amber-600" borderClass="border-amber-200"
              templates={checkoutTemplates} doneSet={checkoutDone}
              onToggle={toggleCheckout} confirmed={confirmedLists.has("checkout")}
              onConfirm={() => setConfirmingList("checkout")} />
            {checkinTemplates.length === 0 && checkoutTemplates.length === 0 && (
              <p className="text-sm text-stone-400 text-center py-12">No checklist items yet.</p>
            )}
          </div>
        )}

        {/* ── GUIDES TAB ── */}
        {tab === "guides" && (
          <div className="p-4 space-y-3">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide px-1 mb-3">Tips & guides</p>
            {importantTips.length > 0 && (
              <div className="space-y-2">
                {importantTips.map(tip => (
                  <div key={tip.id} className="card border-l-2 border-amber-400">
                    <p className="text-sm font-semibold text-stone-900">⚠️ {tip.title}</p>
                    {tip.description && <p className="text-sm text-stone-500 mt-1 leading-relaxed">{tip.description}</p>}
                  </div>
                ))}
              </div>
            )}
            {guideTips.filter(t => t.category === "info").map(tip => (
              <div key={tip.id} className="card">
                <p className="text-sm font-semibold text-stone-900">{tip.title}</p>
                {tip.description && <p className="text-sm text-stone-500 mt-1 leading-relaxed">{tip.description}</p>}
              </div>
            ))}
            {guideTips.length === 0 && (
              <p className="text-sm text-stone-400 text-center py-12">No guides added by the owner yet.</p>
            )}
          </div>
        )}

        {/* ── CHAT TAB ── */}
        {tab === "chat" && (
          <div className="flex flex-col h-full min-h-[calc(100vh-160px)]">
            <div className="px-4 py-3 border-b border-stone-100">
              <p className="text-sm font-medium text-stone-900">Chat with owner</p>
              <p className="text-xs text-stone-400">{cottage.name}</p>
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-3">
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.from === "guest" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                    m.from === "guest"
                      ? "bg-forest-600 text-white rounded-br-sm"
                      : "bg-white border border-stone-200 text-stone-800 rounded-bl-sm"
                  }`}>{m.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={sendChat} className="p-4 border-t border-stone-100 flex gap-2">
              <input className="input flex-1" value={chatInput}
                onChange={e => setChatInput(e.target.value)} placeholder="Message owner…" />
              <button type="submit" className="btn-primary px-3">
                <Send size={15} />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <div className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto bg-white border-t border-stone-200 flex z-40">
        {([
          { key: "home" as Tab, icon: <Home size={18} />, label: "Home" },
          { key: "tasks" as Tab, icon: <ClipboardList size={18} />, label: "Tasks" },
          { key: "guides" as Tab, icon: <BookOpen size={18} />, label: "Guides" },
          { key: "chat" as Tab, icon: <MessageSquare size={18} />, label: "Chat" },
        ]).map(({ key, icon, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex-1 flex flex-col items-center gap-0.5 py-3 text-xs transition-colors ${
              tab === key ? "text-forest-600 font-medium" : "text-stone-400"
            }`}>
            {icon}
            {label}
          </button>
        ))}
        <button onClick={() => setIsFavorited(f => !f)}
          className={`w-12 flex flex-col items-center gap-0.5 py-3 text-xs transition-colors ${isFavorited ? "text-red-400" : "text-stone-300"}`}>
          <Heart size={18} fill={isFavorited ? "currentColor" : "none"} />
        </button>
      </div>
    </div>
  )
}

// ── Checklist section ──────────────────────────────────────────────────────
function ChecklistSection({ listType, label, accentClass, borderClass, templates, doneSet, onToggle, confirmed, onConfirm }: {
  listType: "checkin" | "checkout"; label: string; accentClass: string; borderClass: string
  templates: ChecklistTemplate[]; doneSet: Set<string>
  onToggle: (id: string) => void; confirmed: boolean; onConfirm: () => void
}) {
  if (templates.length === 0) return null
  const allDone = doneSet.size === templates.length
  const pct = templates.length > 0 ? Math.round((doneSet.size / templates.length) * 100) : 0

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-semibold ${accentClass}`}>{label}</span>
          <span className="text-xs text-stone-400">{doneSet.size}/{templates.length}</span>
        </div>
        {confirmed && (
          <span className="text-xs text-forest-600 font-medium bg-forest-50 px-2 py-0.5 rounded-full">✓ Confirmed</span>
        )}
      </div>

      {/* Progress bar */}
      <div className={`w-full bg-stone-100 rounded-full h-1.5 mb-3 overflow-hidden border ${borderClass}`}>
        <div className="bg-forest-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>

      <div className="space-y-1.5 mb-3">
        {templates.map(item => (
          <button key={item.id} onClick={() => !confirmed && onToggle(item.id)} disabled={confirmed}
            className={`flex items-center gap-3 w-full text-left px-1 py-1.5 rounded-lg transition-colors ${!confirmed ? "hover:bg-stone-50" : ""}`}>
            {doneSet.has(item.id)
              ? <CheckSquare size={16} className="text-forest-600 shrink-0" />
              : <Square size={16} className="text-stone-300 shrink-0" />}
            <span className={`text-sm flex-1 ${doneSet.has(item.id) ? "line-through text-stone-400" : "text-stone-800"}`}>
              {item.title}
            </span>
          </button>
        ))}
      </div>

      {!confirmed && (
        <button onClick={onConfirm}
          className={`w-full py-2.5 rounded-xl text-sm font-medium transition-colors ${
            allDone ? "bg-forest-600 text-white hover:bg-forest-800" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
          }`}>
          {allDone ? "All done — mark complete ✓" : "Mark complete (some tasks skipped)"}
        </button>
      )}
    </div>
  )
}

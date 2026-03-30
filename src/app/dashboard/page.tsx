"use client"

import { useEffect, useState } from "react"
import { useCottage } from "@/lib/CottageContext"
import { createClient } from "@/lib/supabase/client"
import { formatDateShort, nightCount } from "@/lib/utils"
import { CalendarDays, CheckSquare, MessageSquare, Users, ExternalLink, Star } from "lucide-react"
import Link from "next/link"
import type { Reservation, Task } from "@/types"

export default function DashboardPage() {
  const { activeCottage, loading } = useCottage()
  const supabase = createClient()
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [avgRating, setAvgRating] = useState<number | null>(null)

  useEffect(() => {
    if (!activeCottage) return
    async function load() {
      const today = new Date().toISOString().split("T")[0]
      const { data: { user } } = await supabase.auth.getUser()
      const [resData, taskData, notifData, ratingData] = await Promise.all([
        supabase.from("reservations").select("*")
          .eq("cottage_id", activeCottage!.id).gte("check_in", today)
          .order("check_in").limit(5),
        supabase.from("tasks").select("*")
          .eq("cottage_id", activeCottage!.id).neq("status", "done")
          .order("priority", { ascending: false }).limit(6),
        supabase.from("notifications").select("id")
          .eq("user_id", user!.id).eq("read", false),
        supabase.from("ratings").select("stars")
          .eq("cottage_id", activeCottage!.id),
      ])
      setReservations(resData.data ?? [])
      setTasks(taskData.data ?? [])
      setUnreadCount(notifData.data?.length ?? 0)
      const ratingList = ratingData.data ?? []
      if (ratingList.length > 0) {
        setAvgRating(ratingList.reduce((s: number, r: { stars: number }) => s + r.stars, 0) / ratingList.length)
      }
    }
    load()
  }, [activeCottage?.id])

  if (loading) return <div className="p-8 text-stone-400 text-sm">Loading…</div>

  if (!activeCottage) {
    return (
      <div className="p-8">
        <h1 className="text-xl font-semibold mb-2">Welcome to Mökki OS</h1>
        <p className="text-stone-500 mb-4">Add your first cottage to get started.</p>
        <p className="text-sm text-stone-400">Click the cottage selector in the sidebar → Add new cottage</p>
      </div>
    )
  }

  const urgentCount = tasks.filter(t => t.priority === "urgent").length

  return (
    <div className="p-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">{activeCottage.name}</h1>
          <p className="text-stone-500 text-sm mt-0.5">
            {[activeCottage.city, activeCottage.country].filter(Boolean).join(", ")}
          </p>
        </div>
        <a
          href={`/c/${activeCottage.slug}`}
          target="_blank"
          className="btn-secondary text-xs flex items-center gap-1.5"
        >
          <ExternalLink size={12} />
          Guest page
        </a>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard label="Next arrival" value={reservations[0] ? formatDateShort(reservations[0].check_in) : "—"}
          sub={reservations[0]?.guest_name ?? "no upcoming stays"}
          icon={<CalendarDays size={16} className="text-forest-600" />} />
        <MetricCard label="Open tasks" value={String(tasks.length)}
          sub={urgentCount > 0 ? `${urgentCount} urgent` : "all on track"}
          icon={<CheckSquare size={16} className="text-forest-600" />} />
        <MetricCard label="Notifications" value={String(unreadCount)} sub="unread"
          icon={<MessageSquare size={16} className="text-forest-600" />} />
        <MetricCard
          label="Avg rating" value={avgRating ? avgRating.toFixed(1) : "—"}
          sub={avgRating ? "★".repeat(Math.round(avgRating)) : "no ratings yet"}
          icon={<Star size={16} className="text-forest-600" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming reservations */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-stone-900">Upcoming stays</h2>
            <Link href="/dashboard/calendar" className="text-xs text-forest-600 hover:underline">View calendar →</Link>
          </div>
          {reservations.length === 0
            ? <p className="text-sm text-stone-400">No upcoming reservations.</p>
            : <div className="space-y-2">
                {reservations.map((r: Reservation) => (
                  <div key={r.id} className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-stone-900">{r.guest_name}</p>
                      <p className="text-xs text-stone-400">
                        {formatDateShort(r.check_in)} – {formatDateShort(r.check_out)} · {nightCount(r.check_in, r.check_out)} nights
                      </p>
                    </div>
                    <span className={r.status === "confirmed" ? "badge-open" : "badge-taken"}>{r.status}</span>
                  </div>
                ))}
              </div>
          }
        </div>

        {/* Open tasks */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-stone-900">Open tasks</h2>
            <Link href="/dashboard/tasks" className="text-xs text-forest-600 hover:underline">View all →</Link>
          </div>
          {tasks.length === 0
            ? <p className="text-sm text-stone-400">No open tasks. Nice! 🎉</p>
            : <div className="space-y-2">
                {tasks.map((t: Task) => (
                  <div key={t.id} className="flex items-center gap-3 py-2 border-b border-stone-100 last:border-0">
                    <div className="w-4 h-4 rounded border border-stone-300 shrink-0" />
                    <span className="text-sm text-stone-700 flex-1">{t.title}</span>
                    {t.priority === "urgent" && <span className="badge-urgent">Urgent</span>}
                  </div>
                ))}
              </div>
          }
        </div>
      </div>

      {/* Cottage quick-info strip */}
      {(activeCottage.size_m2 || activeCottage.beds || activeCottage.has_sauna) && (
        <div className="mt-6 card">
          <div className="flex flex-wrap gap-4 text-sm text-stone-600">
            {activeCottage.size_m2 && <span>{activeCottage.size_m2} m²</span>}
            {activeCottage.beds && <span>{activeCottage.beds} beds</span>}
            {activeCottage.has_sauna && <span>✓ Sauna</span>}
            {activeCottage.has_hot_tub && <span>✓ Hot tub</span>}
            {activeCottage.has_pier && <span>✓ Pier</span>}
            {activeCottage.price_per_night && <span className="ml-auto font-medium text-stone-900">€{activeCottage.price_per_night}/night</span>}
          </div>
        </div>
      )}
    </div>
  )
}

function MetricCard({ label, value, sub, icon }: { label: string; value: string; sub: string; icon: React.ReactNode }) {
  return (
    <div className="bg-stone-100 rounded-xl p-4">
      <div className="flex items-center gap-1.5 mb-2">{icon}<span className="text-xs text-stone-500">{label}</span></div>
      <p className="text-2xl font-semibold text-stone-900">{value}</p>
      <p className="text-xs text-stone-400 mt-0.5">{sub}</p>
    </div>
  )
}

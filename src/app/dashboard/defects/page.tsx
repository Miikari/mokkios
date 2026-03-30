"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { AlertTriangle, Lightbulb, CheckCircle, Clock, Eye, Plus } from "lucide-react"
import type { Defect } from "@/types"

type Filter = "all" | "defect" | "suggestion"
type StatusFilter = "all" | "open" | "acknowledged" | "resolved"

const statusConfig = {
  open:         { label: "Open",         color: "bg-red-50 text-red-700",    icon: <Clock size={12} /> },
  acknowledged: { label: "Acknowledged", color: "bg-amber-50 text-amber-700", icon: <Eye size={12} /> },
  resolved:     { label: "Resolved",     color: "bg-forest-50 text-forest-600", icon: <CheckCircle size={12} /> },
}

export default function DefectsPage() {
  const supabase = createClient()
  const { activeCottage } = useCottage()
  const [defects, setDefects] = useState<Defect[]>([])
  const [filter, setFilter] = useState<Filter>("all")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open")
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Defect | null>(null)
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    if (!activeCottage) return
    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from("defects")
        .select("*")
        .eq("cottage_id", activeCottage!.id)
        .order("created_at", { ascending: false })
      setDefects(data ?? [])
      setLoading(false)
    }
    load()
  }, [activeCottage?.id])

  async function updateStatus(defect: Defect, status: Defect["status"]) {
    setUpdating(true)
    await supabase.from("defects").update({ status }).eq("id", defect.id)
    setDefects(p => p.map(d => d.id === defect.id ? { ...d, status } : d))
    setSelected(d => d?.id === defect.id ? { ...d, status } : d)
    setUpdating(false)
  }

  async function deleteDefect(id: string) {
    await supabase.from("defects").delete().eq("id", id)
    setDefects(p => p.filter(d => d.id !== id))
    setSelected(null)
  }

  const filtered = defects.filter(d => {
    const typeMatch = filter === "all" || d.type === filter
    const statusMatch = statusFilter === "all" || d.status === statusFilter
    return typeMatch && statusMatch
  })

  const counts = {
    open: defects.filter(d => d.status === "open").length,
    defects: defects.filter(d => d.type === "defect").length,
    suggestions: defects.filter(d => d.type === "suggestion").length,
  }

  if (!activeCottage) return <div className="p-8 text-stone-400 text-sm">Select a cottage first.</div>

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Defects & suggestions</h1>
          <p className="text-stone-500 text-sm mt-0.5">Submitted by guests and members</p>
        </div>
        {counts.open > 0 && (
          <span className="badge-urgent text-xs">{counts.open} open</span>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-stone-100 rounded-xl p-4">
          <p className="text-xs text-stone-500 mb-1">Total</p>
          <p className="text-2xl font-semibold text-stone-900">{defects.length}</p>
        </div>
        <div className="bg-red-50 rounded-xl p-4">
          <p className="text-xs text-red-600 mb-1">Defects</p>
          <p className="text-2xl font-semibold text-red-700">{counts.defects}</p>
        </div>
        <div className="bg-blue-50 rounded-xl p-4">
          <p className="text-xs text-blue-600 mb-1">Suggestions</p>
          <p className="text-2xl font-semibold text-blue-700">{counts.suggestions}</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* List */}
        <div className="flex-1 min-w-0">
          {/* Filters */}
          <div className="flex gap-2 mb-4 flex-wrap">
            <div className="flex gap-1 bg-stone-100 p-1 rounded-lg">
              {(["all", "defect", "suggestion"] as Filter[]).map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-md text-xs transition-colors capitalize ${filter === f ? "bg-white text-stone-900 font-medium shadow-sm" : "text-stone-500 hover:text-stone-700"}`}>
                  {f === "all" ? "All types" : f + "s"}
                </button>
              ))}
            </div>
            <div className="flex gap-1 bg-stone-100 p-1 rounded-lg">
              {(["all", "open", "acknowledged", "resolved"] as StatusFilter[]).map(s => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-md text-xs transition-colors capitalize ${statusFilter === s ? "bg-white text-stone-900 font-medium shadow-sm" : "text-stone-500 hover:text-stone-700"}`}>
                  {s === "all" ? "All status" : s}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-stone-400">Loading…</p>
          ) : filtered.length === 0 ? (
            <div className="card text-center py-10">
              <p className="text-stone-400 text-sm">No items match this filter.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(d => (
                <button
                  key={d.id}
                  onClick={() => setSelected(d)}
                  className={`card w-full text-left flex items-start gap-3 hover:border-stone-300 transition-colors ${selected?.id === d.id ? "border-forest-400 bg-forest-50/30" : ""}`}
                >
                  <div className={`mt-0.5 shrink-0 ${d.type === "defect" ? "text-red-500" : "text-blue-500"}`}>
                    {d.type === "defect" ? <AlertTriangle size={16} /> : <Lightbulb size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-sm font-medium text-stone-900 truncate">{d.title}</p>
                      <span className={`shrink-0 flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${statusConfig[d.status].color}`}>
                        {statusConfig[d.status].icon}
                        {statusConfig[d.status].label}
                      </span>
                    </div>
                    <p className="text-xs text-stone-400">
                      {d.submitter_name} · {new Date(d.created_at).toLocaleDateString("fi-FI")}
                    </p>
                    {d.description && (
                      <p className="text-xs text-stone-500 mt-1 line-clamp-2">{d.description}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-full lg:w-72 shrink-0">
            <div className="card sticky top-8">
              <div className="flex items-start gap-2 mb-3">
                <div className={`mt-0.5 shrink-0 ${selected.type === "defect" ? "text-red-500" : "text-blue-500"}`}>
                  {selected.type === "defect" ? <AlertTriangle size={16} /> : <Lightbulb size={16} />}
                </div>
                <div>
                  <p className="text-sm font-medium text-stone-900">{selected.title}</p>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {selected.type === "defect" ? "Defect" : "Suggestion"} · {selected.submitter_name}
                  </p>
                </div>
              </div>

              {selected.description && (
                <p className="text-sm text-stone-600 mb-4 leading-relaxed">{selected.description}</p>
              )}

              <p className="text-xs text-stone-400 mb-3">
                {new Date(selected.created_at).toLocaleString("fi-FI")}
              </p>

              <p className="text-xs font-medium text-stone-600 mb-2">Update status</p>
              <div className="space-y-1.5 mb-4">
                {(["open", "acknowledged", "resolved"] as Defect["status"][]).map(s => (
                  <button
                    key={s}
                    onClick={() => updateStatus(selected, s)}
                    disabled={updating || selected.status === s}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors ${
                      selected.status === s
                        ? statusConfig[s].color + " font-medium"
                        : "bg-stone-50 text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    {statusConfig[s].icon}
                    {statusConfig[s].label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => deleteDefect(selected.id)}
                className="w-full text-xs text-red-400 hover:text-red-600 py-1 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

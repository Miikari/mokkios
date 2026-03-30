"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { ChevronDown, Plus, Check, Home } from "lucide-react"
import { generateBookingCode } from "@/lib/utils"

export default function CottageSwitcher() {
  const supabase = createClient()
  const { cottages, activeCottage, setActiveCottageId, refresh } = useCottage()
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [loading, setLoading] = useState(false)

  async function createCottage(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const slug = newName.trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      + "-" + Math.random().toString(36).slice(2, 6)
    const { data, error } = await supabase.from("cottages").insert({
      owner_id: user!.id,
      name: newName.trim(),
      slug,
      address: "",
      max_guests: 6,
      country: "Finland",
    }).select().single()
    if (!error && data) {
      await refresh()
      setActiveCottageId(data.id)
      setNewName("")
      setCreating(false)
      setOpen(false)
    }
    setLoading(false)
  }

  return (
    <div className="relative px-3 py-2 border-b border-stone-200">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-stone-100 transition-colors text-left"
      >
        <div className="w-6 h-6 rounded bg-forest-600 flex items-center justify-center shrink-0">
          <Home size={12} className="text-white" />
        </div>
        <span className="flex-1 text-sm font-medium text-stone-900 truncate">
          {activeCottage?.name || "Select cottage"}
        </span>
        <ChevronDown size={14} className={`text-stone-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-3 right-3 top-full mt-1 bg-white border border-stone-200 rounded-xl shadow-lg z-50 overflow-hidden">
          {cottages.map(c => (
            <button
              key={c.id}
              onClick={() => { setActiveCottageId(c.id); setOpen(false) }}
              className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-stone-50 transition-colors text-left"
            >
              <div className="w-5 h-5 rounded bg-forest-100 flex items-center justify-center shrink-0">
                <Home size={10} className="text-forest-600" />
              </div>
              <span className="flex-1 text-sm text-stone-800 truncate">{c.name || "Unnamed cottage"}</span>
              {c.id === activeCottage?.id && <Check size={13} className="text-forest-600 shrink-0" />}
            </button>
          ))}

          <div className="border-t border-stone-100">
            {creating ? (
              <form onSubmit={createCottage} className="p-2 flex gap-1.5">
                <input
                  autoFocus
                  className="flex-1 text-sm border border-stone-200 rounded-lg px-2 py-1.5 outline-none focus:border-forest-400"
                  placeholder="Cottage name"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                />
                <button type="submit" disabled={loading}
                  className="px-3 py-1.5 bg-forest-600 text-white text-xs rounded-lg hover:bg-forest-800 disabled:opacity-50">
                  {loading ? "…" : "Add"}
                </button>
                <button type="button" onClick={() => setCreating(false)}
                  className="px-2 py-1.5 text-stone-400 hover:text-stone-600 text-xs">
                  Cancel
                </button>
              </form>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-stone-50 transition-colors text-left text-sm text-stone-500"
              >
                <Plus size={14} />
                Add new cottage
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

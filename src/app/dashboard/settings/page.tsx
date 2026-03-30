"use client"

import { useEffect, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { Plus, X, GripVertical, Pencil, Check, Copy, Trash2 } from "lucide-react"
import type {
  Cottage, CottageTip, ChecklistTemplate,
  CottageAttribute, PricingRange, CottageMember
} from "@/types"

type Tab = "general" | "attributes" | "pricing" | "members" | "lists"

const TABS: { key: Tab; label: string }[] = [
  { key: "general", label: "General" },
  { key: "attributes", label: "Attributes" },
  { key: "pricing", label: "Pricing" },
  { key: "members", label: "Members" },
  { key: "lists", label: "Lists" },
]

export default function SettingsPage() {
  const supabase = createClient()
  const { activeCottage, refresh: refreshCottages } = useCottage()
  const [activeTab, setActiveTab] = useState<Tab>("general")
  const [cottage, setCottage] = useState(activeCottage)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  // Attributes
  const [attributes, setAttributes] = useState<CottageAttribute[]>([])
  const [newAttrLabel, setNewAttrLabel] = useState("")
  const [addingAttr, setAddingAttr] = useState(false)
  const [editingAttrId, setEditingAttrId] = useState<string | null>(null)
  const [editingAttrVal, setEditingAttrVal] = useState("")

  // Pricing
  const [ranges, setRanges] = useState<PricingRange[]>([])
  const [showRangeForm, setShowRangeForm] = useState(false)
  const [newRange, setNewRange] = useState({ label: "", starts_on: "", ends_on: "", price_per_night: "", price_per_weekend: "", price_per_week: "" })

  // Members
  const [members, setMembers] = useState<CottageMember[]>([])
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviting, setInviting] = useState(false)
  const [inviteCopied, setInviteCopied] = useState(false)
  const [memberLink, setMemberLink] = useState("")

  // Lists
  const [tips, setTips] = useState<CottageTip[]>([])
  const [checkinItems, setCheckinItems] = useState<ChecklistTemplate[]>([])
  const [checkoutItems, setCheckoutItems] = useState<ChecklistTemplate[]>([])
  const [addingCheckin, setAddingCheckin] = useState(false)
  const [addingCheckout, setAddingCheckout] = useState(false)
  const [newCheckinTitle, setNewCheckinTitle] = useState("")
  const [newCheckoutTitle, setNewCheckoutTitle] = useState("")
  const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null)
  const [editingChecklistVal, setEditingChecklistVal] = useState("")
  const [showTipForm, setShowTipForm] = useState(false)
  const [newTip, setNewTip] = useState({ title: "", description: "", category: "info" as CottageTip["category"] })
  const [editingTipId, setEditingTipId] = useState<string | null>(null)
  const [editingTipVal, setEditingTipVal] = useState({ title: "", description: "" })

  const checkinRef = useRef<HTMLInputElement>(null)
  const checkoutRef = useRef<HTMLInputElement>(null)
  const attrRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (addingCheckin) checkinRef.current?.focus() }, [addingCheckin])
  useEffect(() => { if (addingCheckout) checkoutRef.current?.focus() }, [addingCheckout])
  useEffect(() => { if (addingAttr) attrRef.current?.focus() }, [addingAttr])

  useEffect(() => {
    if (activeCottage) setCottage(activeCottage)
  }, [activeCottage?.id])

  useEffect(() => {
    async function load() {
      if (!activeCottage) return
      const c = activeCottage
      setMemberLink(`${location.origin}/invite/${c.id}`)
      const [tRes, clRes, atRes, prRes, memRes] = await Promise.all([
        supabase.from("cottage_tips").select("*").eq("cottage_id", c.id).order("sort_order"),
        supabase.from("checklist_templates").select("*").eq("cottage_id", c.id).order("sort_order"),
        supabase.from("cottage_attributes").select("*").eq("cottage_id", c.id).order("sort_order"),
        supabase.from("pricing_ranges").select("*").eq("cottage_id", c.id).order("starts_on"),
        supabase.from("cottage_members").select("*").eq("cottage_id", c.id).order("invited_at"),
      ])
      setTips(tRes.data ?? [])
      const all = (clRes.data ?? []) as ChecklistTemplate[]
      setCheckinItems(all.filter(i => i.list_type === "checkin"))
      setCheckoutItems(all.filter(i => i.list_type === "checkout"))
      setAttributes(atRes.data ?? [])
      setRanges(prRes.data ?? [])
      setMembers(memRes.data ?? [])
    }
    load()
  }, [activeCottage?.id])

  // ─── General save ─────────────────────────────────────────────────────────
  async function saveCottage(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage) return
    setSaving(true)

    // Auto-geocode address → coordinates using Nominatim (free, no key needed)
    let lat = cottage.latitude
    let lng = cottage.longitude
    const fullAddress = [cottage.address, cottage.city, cottage.country].filter(Boolean).join(", ")
    if (fullAddress.trim()) {
      try {
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(fullAddress)}&format=json&limit=1`,
          { headers: { "Accept-Language": "en", "User-Agent": "MokkiOS/1.0" } }
        )
        const geoData = await geoRes.json()
        if (geoData.length > 0) {
          lat = parseFloat(geoData[0].lat)
          lng = parseFloat(geoData[0].lon)
          setCottage(c => c ? { ...c, latitude: lat, longitude: lng } : c)
        }
      } catch {
        // Geocoding failed silently — keep existing coordinates
      }
    }

    await supabase.from("cottages").update({
      name: cottage.name, address: cottage.address, city: cottage.city,
      country: cottage.country, description: cottage.description,
      door_code: cottage.door_code, max_guests: cottage.max_guests,
      year_built: cottage.year_built, nettimokki_url: cottage.nettimokki_url,
      latitude: lat, longitude: lng,
    }).eq("id", cottage.id)
    await refreshCottages()
    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  // ─── Attributes ──────────────────────────────────────────────────────────
  function set(field: keyof Cottage, value: unknown) {
    setCottage(c => c ? { ...c, [field]: value } : c)
  }

  async function saveAttributes() {
    if (!cottage) return
    setSaving(true)
    await supabase.from("cottages").update({
      size_m2: cottage.size_m2, beds: cottage.beds,
      has_sauna: cottage.has_sauna, has_hot_tub: cottage.has_hot_tub,
      has_fridge: cottage.has_fridge, has_freezer: cottage.has_freezer,
      has_microwave: cottage.has_microwave, has_grill: cottage.has_grill,
      grill_type: cottage.grill_type, has_campfire_place: cottage.has_campfire_place,
      has_pier: cottage.has_pier,
      activity_skiing: cottage.activity_skiing, activity_skiing_km: cottage.activity_skiing_km,
      activity_downhill: cottage.activity_downhill, activity_downhill_km: cottage.activity_downhill_km,
      activity_fishing: cottage.activity_fishing, activity_fishing_km: cottage.activity_fishing_km,
      activity_swimming: cottage.activity_swimming, activity_swimming_km: cottage.activity_swimming_km,
      activity_tennis: cottage.activity_tennis, activity_tennis_km: cottage.activity_tennis_km,
      activity_golf: cottage.activity_golf, activity_golf_km: cottage.activity_golf_km,
    }).eq("id", cottage.id)
    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  async function addAttribute() {
    if (!cottage || !newAttrLabel.trim()) return
    const { data, error } = await supabase.from("cottage_attributes").insert({
      cottage_id: cottage.id, label: newAttrLabel.trim(), value: true, sort_order: attributes.length,
    }).select().single()
    if (!error && data) { setAttributes(p => [...p, data as CottageAttribute]); setNewAttrLabel(""); setAddingAttr(false) }
  }

  async function saveAttrEdit(attr: CottageAttribute) {
    const val = editingAttrVal.trim()
    if (!val) { setEditingAttrId(null); return }
    await supabase.from("cottage_attributes").update({ label: val }).eq("id", attr.id)
    setAttributes(p => p.map(a => a.id === attr.id ? { ...a, label: val } : a))
    setEditingAttrId(null)
  }

  async function deleteAttribute(id: string) {
    await supabase.from("cottage_attributes").delete().eq("id", id)
    setAttributes(p => p.filter(a => a.id !== id))
  }

  // ─── Pricing ─────────────────────────────────────────────────────────────
  async function savePricing(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage) return
    setSaving(true)
    await supabase.from("cottages").update({
      price_per_night: cottage.price_per_night,
      price_per_weekend: cottage.price_per_weekend,
      price_per_week: cottage.price_per_week,
    }).eq("id", cottage.id)
    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  async function addRange(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage) return
    const { data, error } = await supabase.from("pricing_ranges").insert({
      cottage_id: cottage.id,
      label: newRange.label,
      starts_on: newRange.starts_on,
      ends_on: newRange.ends_on,
      price_per_night: newRange.price_per_night ? Number(newRange.price_per_night) : null,
      price_per_weekend: newRange.price_per_weekend ? Number(newRange.price_per_weekend) : null,
      price_per_week: newRange.price_per_week ? Number(newRange.price_per_week) : null,
    }).select().single()
    if (!error && data) {
      setRanges(p => [...p, data as PricingRange].sort((a, b) => a.starts_on.localeCompare(b.starts_on)))
      setNewRange({ label: "", starts_on: "", ends_on: "", price_per_night: "", price_per_weekend: "", price_per_week: "" })
      setShowRangeForm(false)
    }
  }

  async function deleteRange(id: string) {
    await supabase.from("pricing_ranges").delete().eq("id", id)
    setRanges(p => p.filter(r => r.id !== id))
  }

  // ─── Members ─────────────────────────────────────────────────────────────
  async function inviteMember(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage || !inviteEmail.trim()) return
    setInviting(true)
    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 16)
    const { data, error } = await supabase.from("cottage_members").insert({
      cottage_id: cottage.id, email: inviteEmail.trim().toLowerCase(),
      status: "pending", invite_token: token,
    }).select().single()
    if (!error && data) { setMembers(p => [...p, data as CottageMember]); setInviteEmail("") }
    setInviting(false)
  }

  async function removeMember(id: string) {
    await supabase.from("cottage_members").delete().eq("id", id)
    setMembers(p => p.filter(m => m.id !== id))
  }

  function copyMemberLink() {
    navigator.clipboard.writeText(memberLink)
    setInviteCopied(true)
    setTimeout(() => setInviteCopied(false), 2000)
  }

  // ─── Checklist & tips ────────────────────────────────────────────────────
  async function addChecklistItem(listType: "checkin" | "checkout") {
    if (!cottage) return
    const title = listType === "checkin" ? newCheckinTitle : newCheckoutTitle
    if (!title.trim()) return
    const list = listType === "checkin" ? checkinItems : checkoutItems
    const { data, error } = await supabase.from("checklist_templates").insert({
      cottage_id: cottage.id, title: title.trim(), list_type: listType, sort_order: list.length,
    }).select().single()
    if (!error && data) {
      const item = data as ChecklistTemplate
      if (listType === "checkin") { setCheckinItems(p => [...p, item]); setNewCheckinTitle(""); setAddingCheckin(false) }
      else { setCheckoutItems(p => [...p, item]); setNewCheckoutTitle(""); setAddingCheckout(false) }
    }
  }

  async function saveChecklistEdit(item: ChecklistTemplate) {
    const val = editingChecklistVal.trim()
    if (!val) { setEditingChecklistId(null); return }
    await supabase.from("checklist_templates").update({ title: val }).eq("id", item.id)
    const up = (p: ChecklistTemplate[]) => p.map(i => i.id === item.id ? { ...i, title: val } : i)
    if (item.list_type === "checkin") setCheckinItems(up); else setCheckoutItems(up)
    setEditingChecklistId(null)
  }

  async function deleteChecklistItem(item: ChecklistTemplate) {
    await supabase.from("checklist_templates").delete().eq("id", item.id)
    if (item.list_type === "checkin") setCheckinItems(p => p.filter(i => i.id !== item.id))
    else setCheckoutItems(p => p.filter(i => i.id !== item.id))
  }

  async function addTip(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage) return
    const { data, error } = await supabase.from("cottage_tips").insert({
      cottage_id: cottage.id, ...newTip, sort_order: tips.length,
    }).select().single()
    if (!error && data) { setTips(p => [...p, data]); setNewTip({ title: "", description: "", category: "info" }); setShowTipForm(false) }
  }

  async function saveTipEdit(tip: CottageTip) {
    const { title, description } = editingTipVal
    if (!title.trim()) { setEditingTipId(null); return }
    await supabase.from("cottage_tips").update({ title: title.trim(), description: description.trim() }).eq("id", tip.id)
    setTips(p => p.map(t => t.id === tip.id ? { ...t, title: title.trim(), description: description.trim() } : t))
    setEditingTipId(null)
  }

  async function deleteTip(id: string) {
    await supabase.from("cottage_tips").delete().eq("id", id)
    setTips(p => p.filter(t => t.id !== id))
  }

  if (!cottage) return <div className="p-8 text-stone-400 text-sm">Loading…</div>

  const categoryLabels: Record<CottageTip["category"], string> = {
    important: "⚠️ Important", info: "ℹ️ Info", activity: "🎯 Activity", checkout_task: "✅ Checkout task",
  }

  // ─── Reusable components ──────────────────────────────────────────────────

  function BoolRow({ label, field, kmField }: { label: string; field: keyof Cottage; kmField?: keyof Cottage }) {
    return (
      <div className="flex items-center justify-between py-2.5 border-b border-stone-100 last:border-0">
        <label className="text-sm text-stone-700 cursor-pointer flex-1" onClick={() => set(field, !cottage![field])}>
          {label}
        </label>
        <div className="flex items-center gap-3">
          {kmField && cottage![field] && (
            <div className="flex items-center gap-1">
              <input
                type="number" min={0} step={0.1}
                placeholder="km"
                value={(cottage![kmField] as number | null) ?? ""}
                onChange={e => set(kmField, e.target.value ? Number(e.target.value) : null)}
                className="w-16 text-xs border border-stone-200 rounded px-2 py-1 outline-none focus:border-forest-400 text-center"
              />
              <span className="text-xs text-stone-400">km</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => set(field, !cottage![field])}
            className={`relative w-10 h-5 rounded-full transition-colors ${cottage![field] ? "bg-forest-600" : "bg-stone-200"}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${cottage![field] ? "translate-x-5" : "translate-x-0.5"}`} />
          </button>
        </div>
      </div>
    )
  }

  function ChecklistList({ listType, items, adding, newTitle, inputRef, onSetAdding, onSetTitle, onAdd }: {
    listType: "checkin" | "checkout"; items: ChecklistTemplate[]; adding: boolean
    newTitle: string; inputRef: React.RefObject<HTMLInputElement>
    onSetAdding: (v: boolean) => void; onSetTitle: (v: string) => void; onAdd: () => void
  }) {
    const isCheckin = listType === "checkin"
    const accent = isCheckin ? "text-forest-600 border-forest-200 hover:bg-forest-50" : "text-amber-600 border-amber-200 hover:bg-amber-50"
    const focusBorder = isCheckin ? "border-forest-400" : "border-amber-400"
    return (
      <div className={isCheckin ? "mb-6" : ""}>
        <div className="flex items-center gap-2 mb-2">
          <span className={`text-xs font-semibold uppercase tracking-wide ${isCheckin ? "text-forest-600" : "text-amber-600"}`}>
            {isCheckin ? "Check-in" : "Check-out"}
          </span>
          <span className="text-xs text-stone-400">{items.length} items</span>
        </div>
        <div className="space-y-1.5">
          {items.map((item, i) => (
            <div key={item.id} className="flex items-center gap-2 px-3 py-2 bg-stone-50 rounded-lg group">
              <GripVertical size={13} className="text-stone-300 shrink-0" />
              <span className="text-xs text-stone-400 w-4 shrink-0">{i + 1}.</span>
              {editingChecklistId === item.id ? (
                <input autoFocus className={`flex-1 text-sm bg-white border ${focusBorder} rounded px-2 py-0.5 outline-none`}
                  value={editingChecklistVal} onChange={e => setEditingChecklistVal(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") saveChecklistEdit(item); if (e.key === "Escape") setEditingChecklistId(null) }}
                  onBlur={() => saveChecklistEdit(item)} />
              ) : (
                <span className="flex-1 text-sm text-stone-700">{item.title}</span>
              )}
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {editingChecklistId === item.id
                  ? <button onClick={() => saveChecklistEdit(item)} className="text-forest-600 p-0.5"><Check size={13} /></button>
                  : <button onClick={() => { setEditingChecklistId(item.id); setEditingChecklistVal(item.title) }} className="text-stone-400 hover:text-stone-600 p-0.5"><Pencil size={13} /></button>}
                <button onClick={() => deleteChecklistItem(item)} className="text-stone-300 hover:text-red-400 p-0.5"><X size={13} /></button>
              </div>
            </div>
          ))}
          {adding ? (
            <div className={`flex items-center gap-2 px-3 py-2 bg-white border ${focusBorder} rounded-lg`}>
              <span className="text-xs text-stone-400 w-4 shrink-0">{items.length + 1}.</span>
              <input ref={inputRef} className="flex-1 text-sm outline-none placeholder:text-stone-300"
                placeholder={`New ${isCheckin ? "check-in" : "check-out"} task…`}
                value={newTitle} onChange={e => onSetTitle(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") onAdd(); if (e.key === "Escape") { onSetAdding(false); onSetTitle("") } }} />
              <button onClick={onAdd} className="text-forest-600 hover:text-forest-800 p-0.5"><Check size={14} /></button>
              <button onClick={() => { onSetAdding(false); onSetTitle("") }} className="text-stone-300 hover:text-stone-500 p-0.5"><X size={13} /></button>
            </div>
          ) : (
            <button onClick={() => onSetAdding(true)}
              className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-dashed transition-colors w-full ${accent}`}>
              <Plus size={13} /> Add {isCheckin ? "check-in" : "check-out"} task
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Cottage settings</h1>
        <a href={`/c/${cottage.slug}`} target="_blank" className="text-xs text-forest-600 hover:underline">
          Preview guest page →
        </a>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-6 bg-stone-100 p-1 rounded-lg w-fit">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`px-4 py-1.5 rounded-md text-sm transition-colors ${activeTab === t.key ? "bg-white text-stone-900 font-medium shadow-sm" : "text-stone-500 hover:text-stone-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── General ── */}
      {activeTab === "general" && (
        <form onSubmit={saveCottage} className="card space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-stone-600 mb-1">Cottage name</label>
              <input className="input" required value={cottage.name} onChange={e => set("name", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Country</label>
              <input className="input" value={cottage.country} onChange={e => set("country", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">City</label>
              <input className="input" value={cottage.city ?? ""} onChange={e => set("city", e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-stone-600 mb-1">Street address</label>
              <input className="input" value={cottage.address} onChange={e => set("address", e.target.value)} />
              <p className="text-xs text-stone-400 mt-1">
                {cottage.latitude && cottage.longitude
                  ? `📍 Location resolved (${cottage.latitude.toFixed(4)}, ${cottage.longitude.toFixed(4)})`
                  : "Coordinates will be resolved automatically when you save."}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Year built</label>
              <input className="input" type="number" min={1800} max={2100} value={cottage.year_built ?? ""}
                onChange={e => set("year_built", e.target.value ? Number(e.target.value) : null)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Max guests</label>
              <input className="input" type="number" min={1} max={50} value={cottage.max_guests}
                onChange={e => set("max_guests", Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Door code</label>
              <input className="input font-mono" value={cottage.door_code ?? ""} onChange={e => set("door_code", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Nettimökki link (optional)</label>
              <input className="input" type="url" placeholder="https://nettimokki.com/…" value={cottage.nettimokki_url ?? ""}
                onChange={e => set("nettimokki_url", e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-stone-600 mb-1">Description</label>
              <textarea className="input resize-none" rows={3} value={cottage.description ?? ""}
                onChange={e => set("description", e.target.value)} />
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? "Saving…" : saved ? "Saved ✓" : "Save changes"}
          </button>
        </form>
      )}

      {/* ── Attributes ── */}
      {activeTab === "attributes" && (
        <div className="space-y-6">
          <div className="card space-y-1">
            <h2 className="font-medium text-stone-900 mb-3">Size & capacity</h2>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Size (m²)</label>
                <input className="input" type="number" min={0} value={cottage.size_m2 ?? ""}
                  onChange={e => set("size_m2", e.target.value ? Number(e.target.value) : null)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Beds</label>
                <input className="input" type="number" min={0} value={cottage.beds ?? ""}
                  onChange={e => set("beds", e.target.value ? Number(e.target.value) : null)} />
              </div>
            </div>

            <h2 className="font-medium text-stone-900 mb-1 pt-2">Amenities</h2>
            <BoolRow label="Sauna" field="has_sauna" />
            <BoolRow label="Hot tub" field="has_hot_tub" />
            <BoolRow label="Fridge" field="has_fridge" />
            <BoolRow label="Freezer" field="has_freezer" />
            <BoolRow label="Microwave" field="has_microwave" />
            <BoolRow label="Grill" field="has_grill" />
            {cottage.has_grill && (
              <div className="pl-4 pb-2">
                <label className="block text-xs font-medium text-stone-600 mb-1">Grill type</label>
                <select className="input w-40" value={cottage.grill_type ?? ""}
                  onChange={e => set("grill_type", e.target.value || null)}>
                  <option value="">Select…</option>
                  <option value="gas">Gas</option>
                  <option value="electric">Electric</option>
                  <option value="charcoal">Charcoal</option>
                </select>
              </div>
            )}
            <BoolRow label="Campfire place" field="has_campfire_place" />
            <BoolRow label="Pier" field="has_pier" />

            <h2 className="font-medium text-stone-900 mb-1 pt-4">Activities nearby</h2>
            <p className="text-xs text-stone-400 mb-2">Toggle on and optionally add distance in km</p>
            <BoolRow label="Skiing (cross-country)" field="activity_skiing" kmField="activity_skiing_km" />
            <BoolRow label="Downhill skiing" field="activity_downhill" kmField="activity_downhill_km" />
            <BoolRow label="Fishing" field="activity_fishing" kmField="activity_fishing_km" />
            <BoolRow label="Swimming" field="activity_swimming" kmField="activity_swimming_km" />
            <BoolRow label="Tennis" field="activity_tennis" kmField="activity_tennis_km" />
            <BoolRow label="Golf" field="activity_golf" kmField="activity_golf_km" />

            <div className="pt-4">
              <button onClick={saveAttributes} disabled={saving} className="btn-primary">
                {saving ? "Saving…" : saved ? "Saved ✓" : "Save attributes"}
              </button>
            </div>
          </div>

          {/* Custom attributes */}
          <div className="card">
            <h2 className="font-medium text-stone-900 mb-3">Custom attributes</h2>
            <p className="text-xs text-stone-400 mb-3">Add anything else your cottage has</p>
            <div className="space-y-1.5">
              {attributes.map(attr => (
                <div key={attr.id} className="flex items-center gap-2 px-3 py-2 bg-stone-50 rounded-lg group">
                  <GripVertical size={13} className="text-stone-300 shrink-0" />
                  {editingAttrId === attr.id ? (
                    <input autoFocus className="flex-1 text-sm bg-white border border-forest-400 rounded px-2 py-0.5 outline-none"
                      value={editingAttrVal} onChange={e => setEditingAttrVal(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") saveAttrEdit(attr); if (e.key === "Escape") setEditingAttrId(null) }}
                      onBlur={() => saveAttrEdit(attr)} />
                  ) : (
                    <span className="flex-1 text-sm text-stone-700">{attr.label}</span>
                  )}
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => { setEditingAttrId(attr.id); setEditingAttrVal(attr.label) }} className="text-stone-400 hover:text-stone-600 p-0.5"><Pencil size={13} /></button>
                    <button onClick={() => deleteAttribute(attr.id)} className="text-stone-300 hover:text-red-400 p-0.5"><X size={13} /></button>
                  </div>
                </div>
              ))}
              {addingAttr ? (
                <div className="flex items-center gap-2 px-3 py-2 bg-white border border-forest-400 rounded-lg">
                  <input ref={attrRef} className="flex-1 text-sm outline-none placeholder:text-stone-300"
                    placeholder="e.g. Rowing boat" value={newAttrLabel} onChange={e => setNewAttrLabel(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") addAttribute(); if (e.key === "Escape") { setAddingAttr(false); setNewAttrLabel("") } }} />
                  <button onClick={addAttribute} className="text-forest-600 p-0.5"><Check size={14} /></button>
                  <button onClick={() => { setAddingAttr(false); setNewAttrLabel("") }} className="text-stone-300 hover:text-stone-500 p-0.5"><X size={13} /></button>
                </div>
              ) : (
                <button onClick={() => setAddingAttr(true)}
                  className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-dashed border-stone-200 text-stone-500 hover:bg-stone-50 w-full">
                  <Plus size={13} /> Add custom attribute
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Pricing ── */}
      {activeTab === "pricing" && (
        <div className="space-y-6">
          <form onSubmit={savePricing} className="card space-y-4">
            <h2 className="font-medium text-stone-900">Base pricing</h2>
            <p className="text-xs text-stone-400">Used when no seasonal range applies</p>
            <div className="grid grid-cols-3 gap-4">
              {([["price_per_night", "€ / night"], ["price_per_weekend", "€ / weekend"], ["price_per_week", "€ / week"]] as const).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-xs font-medium text-stone-600 mb-1">{label}</label>
                  <input className="input" type="number" min={0} step={0.01} value={cottage[field] ?? ""}
                    onChange={e => set(field, e.target.value ? Number(e.target.value) : null)} />
                </div>
              ))}
            </div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving…" : saved ? "Saved ✓" : "Save base pricing"}
            </button>
          </form>

          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-medium text-stone-900">Seasonal pricing</h2>
                <p className="text-xs text-stone-400 mt-0.5">Overrides base pricing for specific date ranges</p>
              </div>
              <button onClick={() => setShowRangeForm(true)} className="btn-secondary text-xs flex items-center gap-1">
                <Plus size={12} /> Add range
              </button>
            </div>

            {ranges.length === 0 && <p className="text-sm text-stone-400">No seasonal ranges yet.</p>}

            <div className="space-y-2">
              {ranges.map(r => (
                <div key={r.id} className="flex items-start justify-between p-3 bg-stone-50 rounded-lg group">
                  <div>
                    <p className="text-sm font-medium text-stone-900">{r.label}</p>
                    <p className="text-xs text-stone-400 mt-0.5">{r.starts_on} → {r.ends_on}</p>
                    <div className="flex gap-3 mt-1">
                      {r.price_per_night && <span className="text-xs text-stone-600">€{r.price_per_night}/night</span>}
                      {r.price_per_weekend && <span className="text-xs text-stone-600">€{r.price_per_weekend}/wknd</span>}
                      {r.price_per_week && <span className="text-xs text-stone-600">€{r.price_per_week}/week</span>}
                    </div>
                  </div>
                  <button onClick={() => deleteRange(r.id)} className="text-stone-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {showRangeForm && (
              <form onSubmit={addRange} className="mt-4 p-4 border border-stone-200 rounded-xl space-y-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Label</label>
                  <input className="input" required placeholder="e.g. Summer 2025" value={newRange.label}
                    onChange={e => setNewRange(r => ({ ...r, label: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">From</label>
                    <input className="input" type="date" required value={newRange.starts_on}
                      onChange={e => setNewRange(r => ({ ...r, starts_on: e.target.value }))} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">To</label>
                    <input className="input" type="date" required value={newRange.ends_on}
                      onChange={e => setNewRange(r => ({ ...r, ends_on: e.target.value }))} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {([["price_per_night", "€/night"], ["price_per_weekend", "€/wknd"], ["price_per_week", "€/week"]] as const).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-xs font-medium text-stone-600 mb-1">{label}</label>
                      <input className="input" type="number" min={0} step={0.01} placeholder="—"
                        value={newRange[field]} onChange={e => setNewRange(r => ({ ...r, [field]: e.target.value }))} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-sm">Add range</button>
                  <button type="button" onClick={() => setShowRangeForm(false)} className="btn-secondary text-sm">Cancel</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Members ── */}
      {activeTab === "members" && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="font-medium text-stone-900 mb-1">Invite by email</h2>
            <p className="text-xs text-stone-400 mb-4">They'll receive an invite and can join the cottage as a member</p>
            <form onSubmit={inviteMember} className="flex gap-2">
              <input className="input flex-1" type="email" placeholder="member@email.com"
                value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} />
              <button type="submit" disabled={inviting} className="btn-primary shrink-0">
                {inviting ? "Inviting…" : "Invite"}
              </button>
            </form>
          </div>

          <div className="card">
            <h2 className="font-medium text-stone-900 mb-1">Invite link</h2>
            <p className="text-xs text-stone-400 mb-3">Anyone with this link can join as a member</p>
            <div className="flex items-center gap-2 p-3 bg-stone-50 rounded-lg">
              <span className="text-xs text-stone-500 flex-1 truncate font-mono">{memberLink}</span>
              <button onClick={copyMemberLink} className="text-xs text-forest-600 flex items-center gap-1 shrink-0 hover:underline">
                <Copy size={12} /> {inviteCopied ? "Copied!" : "Copy"}
              </button>
            </div>
          </div>

          <div className="card">
            <h2 className="font-medium text-stone-900 mb-4">
              Members <span className="text-stone-400 font-normal text-sm ml-1">{members.length}</span>
            </h2>
            {members.length === 0 ? (
              <p className="text-sm text-stone-400">No members yet.</p>
            ) : (
              <div className="space-y-2">
                {members.map(m => (
                  <div key={m.id} className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
                    <div>
                      <p className="text-sm text-stone-800">{m.email}</p>
                      <p className="text-xs text-stone-400 mt-0.5">
                        {m.status === "active" ? "Active member" : "Invite pending"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${m.status === "active" ? "bg-forest-50 text-forest-600" : "bg-stone-100 text-stone-500"}`}>
                        {m.status}
                      </span>
                      <button onClick={() => removeMember(m.id)} className="text-stone-300 hover:text-red-400">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Lists ── */}
      {activeTab === "lists" && (
        <div className="space-y-6">
          <div className="card">
            <div className="mb-4">
              <h2 className="font-medium text-stone-900">Guest checklists</h2>
              <p className="text-xs text-stone-400 mt-0.5">Guests check these off and confirm — you get notified</p>
            </div>
            <ChecklistList listType="checkin" items={checkinItems} adding={addingCheckin}
              newTitle={newCheckinTitle} inputRef={checkinRef}
              onSetAdding={setAddingCheckin} onSetTitle={setNewCheckinTitle}
              onAdd={() => addChecklistItem("checkin")} />
            <ChecklistList listType="checkout" items={checkoutItems} adding={addingCheckout}
              newTitle={newCheckoutTitle} inputRef={checkoutRef}
              onSetAdding={setAddingCheckout} onSetTitle={setNewCheckoutTitle}
              onAdd={() => addChecklistItem("checkout")} />
          </div>

          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-medium text-stone-900">Tips & instructions</h2>
                <p className="text-xs text-stone-400 mt-0.5">Shown on the guest page</p>
              </div>
              <button onClick={() => setShowTipForm(true)} className="btn-secondary text-xs flex items-center gap-1">
                <Plus size={12} /> Add tip
              </button>
            </div>
            {tips.length === 0 && <p className="text-sm text-stone-400 mb-2">No tips yet.</p>}
            <div className="space-y-2">
              {tips.map(tip => (
                <div key={tip.id} className="flex items-start gap-3 p-3 bg-stone-50 rounded-lg group">
                  <GripVertical size={14} className="text-stone-300 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs text-stone-400">{categoryLabels[tip.category]}</span>
                    {editingTipId === tip.id ? (
                      <div className="space-y-1.5 mt-1">
                        <input autoFocus className="w-full text-sm bg-white border border-forest-400 rounded px-2 py-1 outline-none font-medium"
                          value={editingTipVal.title} onChange={e => setEditingTipVal(v => ({ ...v, title: e.target.value }))}
                          onKeyDown={e => { if (e.key === "Enter") saveTipEdit(tip); if (e.key === "Escape") setEditingTipId(null) }} />
                        <textarea className="w-full text-xs bg-white border border-stone-200 rounded px-2 py-1 outline-none resize-none text-stone-500"
                          rows={2} value={editingTipVal.description}
                          onChange={e => setEditingTipVal(v => ({ ...v, description: e.target.value }))} />
                        <div className="flex gap-1.5">
                          <button onClick={() => saveTipEdit(tip)} className="flex items-center gap-1 text-xs text-forest-600 font-medium hover:text-forest-800"><Check size={12} /> Save</button>
                          <button onClick={() => setEditingTipId(null)} className="text-xs text-stone-400 hover:text-stone-600 ml-1">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-stone-800 mt-0.5">{tip.title}</p>
                        {tip.description && <p className="text-xs text-stone-500 mt-0.5">{tip.description}</p>}
                      </>
                    )}
                  </div>
                  {editingTipId !== tip.id && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button onClick={() => { setEditingTipId(tip.id); setEditingTipVal({ title: tip.title, description: tip.description }) }}
                        className="text-stone-400 hover:text-stone-600 p-0.5"><Pencil size={13} /></button>
                      <button onClick={() => deleteTip(tip.id)} className="text-stone-300 hover:text-red-400 p-0.5"><X size={14} /></button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {showTipForm && (
              <form onSubmit={addTip} className="mt-4 p-4 border border-stone-200 rounded-xl space-y-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Category</label>
                  <select className="input" value={newTip.category}
                    onChange={e => setNewTip(t => ({ ...t, category: e.target.value as CottageTip["category"] }))}>
                    <option value="important">⚠️ Important</option>
                    <option value="info">ℹ️ Info</option>
                    <option value="activity">🎯 Activity</option>
                    <option value="checkout_task">✅ Checkout task</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Title</label>
                  <input className="input" required autoFocus value={newTip.title}
                    onChange={e => setNewTip(t => ({ ...t, title: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Description</label>
                  <textarea className="input resize-none" rows={3} value={newTip.description}
                    onChange={e => setNewTip(t => ({ ...t, description: e.target.value }))} />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-sm">Add</button>
                  <button type="button" onClick={() => setShowTipForm(false)} className="btn-secondary text-sm">Cancel</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

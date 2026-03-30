"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { Plus, X, CheckSquare, Square, ChevronDown, User } from "lucide-react"
import type { Todo, CottageMember } from "@/types"

type Filter = "all" | "open" | "urgent" | "done"

export default function TodoPage() {
  const supabase = createClient()
  const { activeCottage } = useCottage()
  const [todos, setTodos] = useState<Todo[]>([])
  const [members, setMembers] = useState<CottageMember[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>("open")
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    title: "", notes: "", priority: "normal" as "normal" | "urgent",
    due_date: "", assigned_to: ""
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!activeCottage) return
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      setCurrentUserId(user?.id ?? null)

      const [todoRes, memberRes] = await Promise.all([
        supabase.from("todos").select("*")
          .eq("cottage_id", activeCottage!.id)
          .order("created_at", { ascending: false }),
        supabase.from("cottage_members").select("*")
          .eq("cottage_id", activeCottage!.id)
          .eq("status", "active"),
      ])
      setTodos(todoRes.data ?? [])
      setMembers(memberRes.data ?? [])
    }
    load()
  }, [activeCottage?.id])

  async function addTodo(e: React.FormEvent) {
    e.preventDefault()
    if (!activeCottage || !form.title.trim()) return
    setSaving(true)
    const { data, error } = await supabase.from("todos").insert({
      cottage_id: activeCottage.id,
      title: form.title.trim(),
      notes: form.notes.trim() || null,
      priority: form.priority,
      due_date: form.due_date || null,
      assigned_to: form.assigned_to || null,
      added_by: currentUserId,
      status: "open",
    }).select().single()
    if (!error && data) {
      setTodos(p => [data as Todo, ...p])
      setForm({ title: "", notes: "", priority: "normal", due_date: "", assigned_to: "" })
      setShowAdd(false)
    }
    setSaving(false)
  }

  async function toggleTodo(todo: Todo) {
    const status = todo.status === "done" ? "open" : "done"
    await supabase.from("todos").update({ status }).eq("id", todo.id)
    setTodos(p => p.map(t => t.id === todo.id ? { ...t, status } : t))
  }

  async function deleteTodo(id: string) {
    await supabase.from("todos").delete().eq("id", id)
    setTodos(p => p.filter(t => t.id !== id))
  }

  const filtered = todos.filter(t => {
    if (filter === "all") return true
    if (filter === "open") return t.status === "open"
    if (filter === "urgent") return t.priority === "urgent" && t.status === "open"
    if (filter === "done") return t.status === "done"
    return true
  })

  const counts = {
    all: todos.length,
    open: todos.filter(t => t.status === "open").length,
    urgent: todos.filter(t => t.priority === "urgent" && t.status === "open").length,
    done: todos.filter(t => t.status === "done").length,
  }

  function memberName(userId: string | null) {
    if (!userId) return null
    const m = members.find(m => m.user_id === userId)
    return m?.email.split("@")[0] ?? "Unknown"
  }

  if (!activeCottage) return <div className="p-8 text-stone-400 text-sm">Select a cottage first.</div>

  return (
    <div className="p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">To-do</h1>
          <p className="text-stone-500 text-sm mt-0.5">Shared with owner and members</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-1.5">
          <Plus size={14} /> Add item
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-6 bg-stone-100 p-1 rounded-lg w-fit">
        {(["open", "urgent", "all", "done"] as Filter[]).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-md text-sm transition-colors capitalize ${filter === f ? "bg-white text-stone-900 font-medium shadow-sm" : "text-stone-500 hover:text-stone-700"}`}>
            {f}
            <span className="ml-1.5 text-xs text-stone-400">{counts[f]}</span>
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2">
        {filtered.length === 0 && (
          <div className="card text-center py-8">
            <p className="text-stone-400 text-sm">
              {filter === "done" ? "Nothing completed yet." : "Nothing here — add something above."}
            </p>
          </div>
        )}
        {filtered.map(todo => (
          <div key={todo.id} className="card flex items-start gap-3 group">
            <button onClick={() => toggleTodo(todo)} className="mt-0.5 shrink-0 text-stone-400 hover:text-forest-600 transition-colors">
              {todo.status === "done"
                ? <CheckSquare size={18} className="text-forest-600" />
                : <Square size={18} />}
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-sm font-medium ${todo.status === "done" ? "line-through text-stone-400" : "text-stone-900"}`}>
                  {todo.title}
                </span>
                {todo.priority === "urgent" && todo.status !== "done" && (
                  <span className="badge-urgent">Urgent</span>
                )}
              </div>

              {todo.notes && (
                <p className="text-xs text-stone-500 mt-0.5">{todo.notes}</p>
              )}

              <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                {todo.due_date && (
                  <span className={`text-xs ${new Date(todo.due_date) < new Date() && todo.status !== "done" ? "text-red-500 font-medium" : "text-stone-400"}`}>
                    Due {todo.due_date}
                  </span>
                )}
                {todo.assigned_to && (
                  <span className="flex items-center gap-1 text-xs text-stone-400">
                    <User size={11} />
                    {memberName(todo.assigned_to)}
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={() => deleteTodo(todo.id)}
              className="text-stone-200 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 mt-0.5 shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-semibold text-stone-900">New to-do item</h2>
              <button onClick={() => setShowAdd(false)}><X size={16} className="text-stone-400" /></button>
            </div>
            <form onSubmit={addTodo} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Task</label>
                <input className="input" required autoFocus placeholder="e.g. Buy more firewood"
                  value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Notes (optional)</label>
                <textarea className="input resize-none" rows={2} placeholder="Any extra details…"
                  value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Priority</label>
                  <select className="input" value={form.priority}
                    onChange={e => setForm(f => ({ ...f, priority: e.target.value as "normal" | "urgent" }))}>
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Due date</label>
                  <input className="input" type="date" value={form.due_date}
                    onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
                </div>
              </div>
              {members.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Assign to (optional)</label>
                  <select className="input" value={form.assigned_to}
                    onChange={e => setForm(f => ({ ...f, assigned_to: e.target.value }))}>
                    <option value="">Unassigned</option>
                    {members.map(m => (
                      <option key={m.id} value={m.user_id ?? ""}>{m.email}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? "Adding…" : "Add to list"}
                </button>
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

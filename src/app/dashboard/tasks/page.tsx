"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { Plus, X, CheckSquare, Square } from "lucide-react"
import type { Task } from "@/types"

type Filter = "all" | "urgent" | "open" | "done"

export default function TasksPage() {
  const supabase = createClient()
  const { activeCottage: cottage } = useCottage()
  const [tasks, setTasks] = useState<Task[]>([])
  const [filter, setFilter] = useState<Filter>("all")
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ title: "", priority: "normal" as "normal" | "urgent", due_date: "" })

  useEffect(() => {
    if (!cottage) return
    async function load() {
      const { data: t } = await supabase.from("tasks").select("*")
        .eq("cottage_id", cottage!.id).order("created_at", { ascending: false })
      setTasks(t ?? [])
    }
    load()
  }, [cottage?.id])

  async function toggleTask(task: Task) {
    const newStatus = task.status === "done" ? "open" : "done"
    await supabase.from("tasks").update({ status: newStatus }).eq("id", task.id)
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: newStatus } : t))
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault()
    if (!cottage) return
    const { data, error } = await supabase.from("tasks").insert({
      cottage_id: cottage.id,
      title: form.title,
      priority: form.priority,
      due_date: form.due_date || null,
      status: "open",
    }).select().single()
    if (!error && data) {
      setTasks(prev => [data, ...prev])
      setForm({ title: "", priority: "normal", due_date: "" })
      setShowAdd(false)
    }
  }

  async function deleteTask(id: string) {
    await supabase.from("tasks").delete().eq("id", id)
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  const filtered = tasks.filter(t => {
    if (filter === "all") return true
    if (filter === "urgent") return t.priority === "urgent"
    if (filter === "open") return t.status !== "done"
    if (filter === "done") return t.status === "done"
    return true
  })

  const counts = {
    all: tasks.length,
    urgent: tasks.filter(t => t.priority === "urgent" && t.status !== "done").length,
    open: tasks.filter(t => t.status !== "done").length,
    done: tasks.filter(t => t.status === "done").length,
  }

  return (
    <div className="p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Tasks</h1>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-1.5">
          <Plus size={14} /> Add task
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-6 bg-stone-100 p-1 rounded-lg w-fit">
        {(["all", "open", "urgent", "done"] as Filter[]).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
              filter === f ? "bg-white text-stone-900 font-medium shadow-sm" : "text-stone-500 hover:text-stone-700"
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
            <span className="ml-1.5 text-xs text-stone-400">{counts[f]}</span>
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="space-y-2">
        {filtered.length === 0 && (
          <p className="text-sm text-stone-400 py-4">No tasks here.</p>
        )}
        {filtered.map(task => (
          <div
            key={task.id}
            className="card flex items-center gap-3 py-3 px-4"
          >
            <button onClick={() => toggleTask(task)} className="shrink-0 text-stone-400 hover:text-forest-600 transition-colors">
              {task.status === "done"
                ? <CheckSquare size={18} className="text-forest-600" />
                : <Square size={18} />}
            </button>
            <span className={`flex-1 text-sm ${task.status === "done" ? "line-through text-stone-400" : "text-stone-800"}`}>
              {task.title}
            </span>
            {task.due_date && (
              <span className="text-xs text-stone-400">{task.due_date}</span>
            )}
            {task.priority === "urgent" && task.status !== "done" && (
              <span className="badge-urgent">Urgent</span>
            )}
            <button onClick={() => deleteTask(task.id)} className="text-stone-300 hover:text-red-400 transition-colors ml-1">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Add task modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-semibold">New task</h2>
              <button onClick={() => setShowAdd(false)}><X size={16} className="text-stone-400" /></button>
            </div>
            <form onSubmit={addTask} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Task</label>
                <input className="input" required autoFocus value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Priority</label>
                <select className="input" value={form.priority}
                  onChange={e => setForm(f => ({ ...f, priority: e.target.value as "normal" | "urgent" }))}>
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Due date (optional)</label>
                <input className="input" type="date" value={form.due_date}
                  onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn-primary flex-1">Add task</button>
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

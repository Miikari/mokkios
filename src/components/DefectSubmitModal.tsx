"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { AlertTriangle, Lightbulb, X, ChevronDown } from "lucide-react"

interface Props {
  cottageId: string
  reservationId: string | null
  submittedBy: string | null
  onClose: () => void
}

type SubmitType = "defect" | "suggestion"

export default function DefectSubmitModal({ cottageId, reservationId, submittedBy, onClose }: Props) {
  const supabase = createClient()
  const [type, setType] = useState<SubmitType>("defect")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [name, setName] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !name.trim()) return
    setSubmitting(true)

    await supabase.from("defects").insert({
      cottage_id: cottageId,
      reservation_id: reservationId,
      submitted_by: submittedBy,
      submitter_name: name.trim(),
      type,
      title: title.trim(),
      description: description.trim() || null,
      status: "open",
    })

    setSubmitting(false)
    setDone(true)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end justify-center z-50 p-4 pb-8">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl">
        {done ? (
          <div className="p-6 text-center">
            <div className="text-3xl mb-3">{type === "defect" ? "🔧" : "💡"}</div>
            <p className="font-semibold text-stone-900 mb-1">
              {type === "defect" ? "Defect reported" : "Suggestion submitted"}
            </p>
            <p className="text-sm text-stone-500 mb-5">
              The owner has been notified. Thank you!
            </p>
            <button onClick={onClose} className="btn-primary w-full">Close</button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-stone-100">
              <h2 className="font-semibold text-stone-900">Report an issue</h2>
              <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Type toggle */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setType("defect")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                    type === "defect"
                      ? "bg-red-50 border-red-200 text-red-700"
                      : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                  }`}
                >
                  <AlertTriangle size={14} /> Defect
                </button>
                <button
                  type="button"
                  onClick={() => setType("suggestion")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                    type === "suggestion"
                      ? "bg-blue-50 border-blue-200 text-blue-700"
                      : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                  }`}
                >
                  <Lightbulb size={14} /> Suggestion
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Your name</label>
                <input
                  className="input" required
                  placeholder="How should we address you?"
                  value={name} onChange={e => setName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  {type === "defect" ? "What is broken or not working?" : "What would you suggest?"}
                </label>
                <input
                  className="input" required autoFocus
                  placeholder={type === "defect" ? "e.g. Sauna heater not working" : "e.g. Add more firewood storage"}
                  value={title} onChange={e => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Details <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <textarea
                  className="input resize-none" rows={3}
                  placeholder="Any additional details that might help…"
                  value={description} onChange={e => setDescription(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !title.trim() || !name.trim()}
                className="btn-primary w-full py-3 disabled:opacity-50"
              >
                {submitting ? "Submitting…" : "Submit"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

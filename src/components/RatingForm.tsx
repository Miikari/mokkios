"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"

interface Props {
  cottageId: string
  reservationId: string
  guestName: string
  onDone: () => void
}

export default function RatingForm({ cottageId, reservationId, guestName, onDone }: Props) {
  const supabase = createClient()
  const [stars, setStars] = useState(0)
  const [hovered, setHovered] = useState(0)
  const [review, setReview] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [skipped, setSkipped] = useState(false)

  const labels = ["", "Poor", "Fair", "Good", "Great", "Excellent"]

  async function submit() {
    if (stars === 0) return
    setSubmitting(true)
    await supabase.from("ratings").upsert({
      cottage_id: cottageId,
      reservation_id: reservationId,
      guest_name: guestName,
      stars,
      review: review.trim() || null,
    }, { onConflict: "reservation_id" })
    setSubmitting(false)
    setDone(true)
  }

  if (skipped) return null

  if (done) {
    return (
      <div className="card text-center py-6">
        <div className="text-2xl mb-2">{"★".repeat(stars)}</div>
        <p className="font-medium text-stone-900 text-sm">Thanks for your rating!</p>
        <p className="text-xs text-stone-400 mt-1">Your feedback helps future guests.</p>
      </div>
    )
  }

  return (
    <div className="card">
      <p className="text-sm font-medium text-stone-900 mb-1">How was your stay?</p>
      <p className="text-xs text-stone-400 mb-4">Leave a rating for {guestName}</p>

      {/* Star picker */}
      <div className="flex items-center gap-1 mb-1">
        {[1, 2, 3, 4, 5].map(s => (
          <button
            key={s}
            onMouseEnter={() => setHovered(s)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => setStars(s)}
            className="text-2xl transition-transform hover:scale-110"
          >
            <span className={(hovered || stars) >= s ? "text-amber-400" : "text-stone-200"}>★</span>
          </button>
        ))}
        {(hovered || stars) > 0 && (
          <span className="text-xs text-stone-500 ml-2">{labels[hovered || stars]}</span>
        )}
      </div>

      {/* Review text — only shown once star selected */}
      {stars > 0 && (
        <div className="mt-3">
          <textarea
            className="input resize-none text-sm"
            rows={3}
            placeholder="Share what you loved or what could be better (optional)…"
            value={review}
            onChange={e => setReview(e.target.value)}
          />
        </div>
      )}

      <div className="flex gap-2 mt-3">
        <button
          onClick={submit}
          disabled={stars === 0 || submitting}
          className="btn-primary flex-1 disabled:opacity-40"
        >
          {submitting ? "Submitting…" : "Submit rating"}
        </button>
        <button onClick={() => setSkipped(true)} className="btn-secondary text-xs px-3">
          Skip
        </button>
      </div>
    </div>
  )
}

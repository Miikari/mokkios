"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useCottage } from "@/lib/CottageContext"
import { Trash2 } from "lucide-react"
import type { Rating } from "@/types"

function StarDisplay({ stars, size = "sm" }: { stars: number; size?: "sm" | "lg" }) {
  return (
    <span className={size === "lg" ? "text-2xl" : "text-base"}>
      {[1, 2, 3, 4, 5].map(s => (
        <span key={s} className={s <= stars ? "text-amber-400" : "text-stone-200"}>★</span>
      ))}
    </span>
  )
}

export default function RatingsPage() {
  const supabase = createClient()
  const { activeCottage } = useCottage()
  const [ratings, setRatings] = useState<Rating[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeCottage) return
    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from("ratings")
        .select("*")
        .eq("cottage_id", activeCottage!.id)
        .order("created_at", { ascending: false })
      setRatings(data ?? [])
      setLoading(false)
    }
    load()
  }, [activeCottage?.id])

  async function deleteRating(id: string) {
    await supabase.from("ratings").delete().eq("id", id)
    setRatings(p => p.filter(r => r.id !== id))
  }

  const avg = ratings.length > 0
    ? ratings.reduce((sum, r) => sum + r.stars, 0) / ratings.length
    : null

  const distribution = [5, 4, 3, 2, 1].map(s => ({
    stars: s,
    count: ratings.filter(r => r.stars === s).length,
    pct: ratings.length > 0 ? (ratings.filter(r => r.stars === s).length / ratings.length) * 100 : 0,
  }))

  const withReview = ratings.filter(r => r.review)

  if (!activeCottage) return <div className="p-8 text-stone-400 text-sm">Select a cottage first.</div>

  return (
    <div className="p-8 max-w-3xl">
      <h1 className="text-2xl font-semibold mb-6">Ratings</h1>

      {loading ? (
        <p className="text-sm text-stone-400">Loading…</p>
      ) : ratings.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-3xl mb-3">⭐</p>
          <p className="font-medium text-stone-900">No ratings yet</p>
          <p className="text-sm text-stone-400 mt-1">
            Guests can rate their stay after confirming checkout tasks.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary */}
          <div className="card">
            <div className="flex items-start gap-8">
              {/* Average */}
              <div className="text-center shrink-0">
                <p className="text-5xl font-semibold text-stone-900 leading-none mb-1">
                  {avg!.toFixed(1)}
                </p>
                <StarDisplay stars={Math.round(avg!)} size="lg" />
                <p className="text-xs text-stone-400 mt-1">{ratings.length} {ratings.length === 1 ? "review" : "reviews"}</p>
              </div>

              {/* Distribution bars */}
              <div className="flex-1 space-y-1.5">
                {distribution.map(d => (
                  <div key={d.stars} className="flex items-center gap-2">
                    <span className="text-xs text-stone-500 w-3 shrink-0">{d.stars}</span>
                    <span className="text-amber-400 text-xs shrink-0">★</span>
                    <div className="flex-1 bg-stone-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-amber-400 h-2 rounded-full transition-all"
                        style={{ width: `${d.pct}%` }}
                      />
                    </div>
                    <span className="text-xs text-stone-400 w-4 text-right shrink-0">{d.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Written reviews */}
          {withReview.length > 0 && (
            <div>
              <h2 className="font-medium text-stone-900 mb-3">Written reviews</h2>
              <div className="space-y-3">
                {withReview.map(r => (
                  <div key={r.id} className="card group">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <StarDisplay stars={r.stars} />
                        <p className="text-sm font-medium text-stone-900 mt-1">{r.guest_name}</p>
                        <p className="text-xs text-stone-400">
                          {new Date(r.created_at).toLocaleDateString("fi-FI")}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteRating(r.id)}
                        className="text-stone-200 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                        title="Remove review"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="text-sm text-stone-600 leading-relaxed">"{r.review}"</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All ratings without reviews */}
          {ratings.filter(r => !r.review).length > 0 && (
            <div>
              <h2 className="font-medium text-stone-900 mb-3">Star ratings only</h2>
              <div className="card divide-y divide-stone-100">
                {ratings.filter(r => !r.review).map(r => (
                  <div key={r.id} className="flex items-center justify-between py-2.5 group">
                    <div className="flex items-center gap-3">
                      <StarDisplay stars={r.stars} />
                      <span className="text-sm text-stone-700">{r.guest_name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-stone-400">
                        {new Date(r.created_at).toLocaleDateString("fi-FI")}
                      </span>
                      <button
                        onClick={() => deleteRating(r.id)}
                        className="text-stone-200 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

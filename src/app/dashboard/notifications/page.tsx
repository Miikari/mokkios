import { createClient } from "@/lib/supabase/server"
import { formatDate } from "@/lib/utils"
import type { Notification } from "@/types"

const icons: Record<Notification["type"], string> = {
  checkin: "🏠",
  checkout: "👋",
  task_done: "✅",
  new_reservation: "📅",
  message: "💬",
}

export default async function NotificationsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(50)

  // Mark all as read
  await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", user!.id)
    .eq("read", false)

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-semibold mb-6">Notifications</h1>

      {notifications?.length === 0 ? (
        <div className="card text-center py-10">
          <p className="text-stone-400 text-sm">No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications?.map((n: Notification) => (
            <div
              key={n.id}
              className={`card flex items-start gap-4 py-4 ${!n.read ? "border-forest-100 bg-forest-50/40" : ""}`}
            >
              <span className="text-xl shrink-0">{icons[n.type]}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-stone-900">{n.title}</p>
                <p className="text-sm text-stone-500">{n.body}</p>
              </div>
              <span className="text-xs text-stone-400 shrink-0 mt-0.5">
                {formatDate(n.created_at)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

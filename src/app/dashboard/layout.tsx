import Link from "next/link"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { CottageProvider } from "@/lib/CottageContext"
import CottageSwitcher from "@/components/CottageSwitcher"
import { LogOut, CalendarDays, CheckSquare, Home, Bell, Settings, AlertTriangle, ListTodo, Star } from "lucide-react"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  return (
    <CottageProvider>
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="w-56 bg-white border-r border-stone-200 flex flex-col shrink-0">
          {/* Logo */}
          <div className="px-5 py-4 border-b border-stone-200">
            <span className="font-semibold text-stone-900">Mökki OS</span>
          </div>

          {/* Cottage switcher */}
          <CottageSwitcher />

          {/* Nav */}
          <nav className="flex-1 px-3 py-4 space-y-1">
            <NavItem href="/dashboard" icon={<Home size={16} />} label="Overview" />
            <NavItem href="/dashboard/calendar" icon={<CalendarDays size={16} />} label="Calendar" />
            <NavItem href="/dashboard/tasks" icon={<CheckSquare size={16} />} label="Tasks" />
            <NavItem href="/dashboard/todos" icon={<ListTodo size={16} />} label="To-do" />
            <NavItem href="/dashboard/defects" icon={<AlertTriangle size={16} />} label="Defects" />
            <NavItem href="/dashboard/ratings" icon={<Star size={16} />} label="Ratings" />
            <NavItem href="/dashboard/notifications" icon={<Bell size={16} />} label="Notifications" />
            <NavItem href="/dashboard/settings" icon={<Settings size={16} />} label="Settings" />
          </nav>

          {/* User */}
          <div className="px-3 py-4 border-t border-stone-200">
            <p className="text-xs text-stone-500 px-2 mb-2 truncate">{user.email}</p>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="flex items-center gap-2 text-sm text-stone-500 hover:text-stone-900 px-2 py-1.5 rounded-lg hover:bg-stone-100 w-full transition-colors"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </form>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 bg-stone-50 overflow-auto">
          {children}
        </main>
      </div>
    </CottageProvider>
  )
}

function NavItem({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 px-2 py-2 rounded-lg text-sm text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
    >
      {icon}
      {label}
    </Link>
  )
}

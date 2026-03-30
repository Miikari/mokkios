"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import type { Cottage } from "@/types"

interface CottageContextValue {
  cottages: Cottage[]
  activeCottage: Cottage | null
  setActiveCottageId: (id: string) => void
  loading: boolean
  refresh: () => Promise<void>
}

const CottageContext = createContext<CottageContextValue>({
  cottages: [], activeCottage: null,
  setActiveCottageId: () => {}, loading: true, refresh: async () => {}
})

export function CottageProvider({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const [cottages, setCottages] = useState<Cottage[]>([])
  const [activeCottageId, setActiveCottageId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase
      .from("cottages")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at")
    const list = (data ?? []) as Cottage[]
    setCottages(list)
    // Restore last selected or default to first
    const stored = localStorage.getItem("active_cottage_id")
    const valid = stored && list.find(c => c.id === stored)
    setActiveCottageId(valid ? stored : list[0]?.id ?? null)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  function handleSetActive(id: string) {
    setActiveCottageId(id)
    localStorage.setItem("active_cottage_id", id)
  }

  const activeCottage = cottages.find(c => c.id === activeCottageId) ?? null

  return (
    <CottageContext.Provider value={{
      cottages, activeCottage,
      setActiveCottageId: handleSetActive,
      loading, refresh: load,
    }}>
      {children}
    </CottageContext.Provider>
  )
}

export function useCottage() {
  return useContext(CottageContext)
}

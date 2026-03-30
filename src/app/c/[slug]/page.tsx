import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import GuestCheckinFlow from "./GuestCheckinFlow"
import type { Cottage, CottageTip, Reservation, ChecklistTemplate } from "@/types"

interface Props {
  params: { slug: string }
  searchParams: { code?: string }
}

export async function generateMetadata({ params }: Props) {
  const supabase = createClient()
  const { data: cottage } = await supabase
    .from("cottages")
    .select("name, description")
    .eq("slug", params.slug)
    .single()
  return {
    title: cottage ? `${cottage.name} — Mökki OS` : "Cottage",
    description: cottage?.description ?? undefined,
  }
}

export default async function GuestPage({ params, searchParams }: Props) {
  const supabase = createClient()

  const { data: cottage } = await supabase
    .from("cottages")
    .select("*")
    .eq("slug", params.slug)
    .single()

  if (!cottage) notFound()

  const { data: tips } = await supabase
    .from("cottage_tips")
    .select("*")
    .eq("cottage_id", cottage.id)
    .order("sort_order")

  const { data: checklists } = await supabase
    .from("checklist_templates")
    .select("*")
    .eq("cottage_id", cottage.id)
    .order("sort_order")

  const allChecklists = (checklists ?? []) as ChecklistTemplate[]
  const checkinTemplates = allChecklists.filter(c => c.list_type === "checkin")
  const checkoutTemplates = allChecklists.filter(c => c.list_type === "checkout")

  const today = new Date().toISOString().split("T")[0]
  const future = new Date(Date.now() + 60 * 86400 * 1000).toISOString().split("T")[0]

  const { data: reservations } = await supabase
    .from("reservations")
    .select("check_in, check_out, status")
    .eq("cottage_id", cottage.id)
    .gte("check_out", today)
    .lte("check_in", future)
    .neq("status", "cancelled")
    .order("check_in")

  let activeReservation: Reservation | null = null
  if (searchParams.code) {
    const { data: res } = await supabase
      .from("reservations")
      .select("*")
      .eq("cottage_id", cottage.id)
      .eq("booking_code", searchParams.code.toUpperCase())
      .single()
    activeReservation = res ?? null
  }

  return (
    <GuestCheckinFlow
      cottage={cottage as Cottage}
      tips={(tips ?? []) as CottageTip[]}
      checkinTemplates={checkinTemplates}
      checkoutTemplates={checkoutTemplates}
      reservations={(reservations ?? []) as Pick<Reservation, "check_in" | "check_out" | "status">[]}
      initialReservation={activeReservation}
      bookingCode={searchParams.code?.toUpperCase() ?? null}
    />
  )
}

import { useEffect, useState } from "react"
import type { OrderDetail, OrderSummary } from "../types/orders"
import { useCatalog } from "./useCatalog"
import type { Order as PanelOrder } from "../components/order-card"

export function useOrders(customDate?: string) {
  const [orders, setOrders] = useState<PanelOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { catalog } = useCatalog()

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true)
      try {
        console.log("🕒 Buscando pedidos modificados nas últimas 8 horas...")

        const url = `${import.meta.env.VITE_CARDAPIO_API}/api/partner/v1/orders`

        const res = await fetch(url, {
          headers: { "X-API-KEY": import.meta.env.VITE_CARDAPIO_TOKEN! },
        })

        if (!res.ok) throw new Error(`Erro ${res.status}`)

        const data = await res.json()
        const allOrders: OrderSummary[] = data || []

        console.log(`📦 Recebidos ${allOrders.length} pedidos modificados`)

        // 🔥 Mantém apenas os que não estão finalizados nem cancelados
        const activeOrders = allOrders.filter(
          (o) => o.status !== "closed" && o.status !== "canceled"
        )

        console.log(`🧮 ${activeOrders.length} pedidos ativos para detalhar`)

        const detailedOrders: PanelOrder[] = []

        // 🚀 Faz as requisições de detalhes em paralelo, mas com controle de carga
        for (const order of activeOrders) {
          try {
            const detailRes = await fetch(
              `${import.meta.env.VITE_CARDAPIO_API}/api/partner/v1/orders/${order.id}`,
              { headers: { "X-API-KEY": import.meta.env.VITE_CARDAPIO_TOKEN! } }
            )

            if (!detailRes.ok) continue
            const detail: OrderDetail = await detailRes.json()

            const status = convertStatus(detail.status)
            const scheduled = detail.schedule?.scheduled_date_time_start
              ? new Date(detail.schedule.scheduled_date_time_start).toLocaleDateString("pt-BR")
              : null
            const created = new Date(detail.created_at).toLocaleDateString("pt-BR")

            const items = detail.items.map((i) => {
              const prod = catalog.get(i.item_id)
              return {
                id: i.item_id,
                name: i.name,
                image:
                  prod?.image?.thumbnail_url ||
                  "https://placehold.co/200x200/1e1e1e/aaa?text=Sem+Imagem",
                quantity: i.quantity,
              }
            })

            detailedOrders.push({
              id: detail.display_id,
              image:
                items[0]?.image ||
                "https://placehold.co/200x200?text=Sem+Imagem",
              date: created,
              time: new Date(detail.created_at).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              }),
              status,
              itemCount: items.length,
              customerName: detail.customer?.name || "—",
              scheduledDate: scheduled || undefined,
              items,
            })
          } catch (err) {
            console.warn("⚠️ Erro ao buscar detalhes do pedido", order.id, err)
          }
        }

        // 🧩 Ordena por data/hora
        detailedOrders.sort((a, b) => {
          const [aDateStr, bDateStr] = [a.scheduledDate || a.date, b.scheduledDate || b.date]
          const [aDay, aMonth, aYear] = aDateStr.split("/").map(Number)
          const [bDay, bMonth, bYear] = bDateStr.split("/").map(Number)
          const [aHour, aMin] = a.time.split(":").map(Number)
          const [bHour, bMin] = b.time.split(":").map(Number)
          const aDate = new Date(aYear, aMonth - 1, aDay, aHour, aMin)
          const bDate = new Date(bYear, bMonth - 1, bDay, bHour, bMin)
          return aDate.getTime() - bDate.getTime()
        })

        console.log(`✅ Total final: ${detailedOrders.length} pedidos ativos`)
        setOrders(detailedOrders)
      } catch (err) {
        console.error("❌ Erro no fetchOrders:", err)
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()
    const interval = setInterval(fetchOrders, 600_000) // a cada 10 minutos
    return () => clearInterval(interval)
  }, [catalog, customDate])

  return { orders, loading, error }
}

function convertStatus(apiStatus: string): PanelOrder["status"] {
  switch (apiStatus) {
    case "waiting_confirmation":
    case "pending_payment":
    case "pending_online_payment":
      return "Aguardando"
    case "confirmed":
      return "Em Produção"
    case "ready":
      return "Esperando Retirada"
    case "released":
      return "Saiu para Entrega"
    case "closed":
      return "Finalizado"
    case "scheduled_confirmed":
      return "Agendado"
    default:
      return "Aguardando"
  }
}

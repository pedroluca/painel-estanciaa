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
        // 🧭 define data de filtro
        let targetDate: string
        console.log("🗓️ Data customizada:", customDate)
        if (customDate) {
          const [y, m, d] = customDate.split("-").map(Number)
          targetDate = new Date(y, m - 1, d).toLocaleDateString("pt-BR")
        } else {
          targetDate = new Date().toLocaleDateString("pt-BR")
        }

        // 📆 intervalo de 7 dias
        const today = new Date()
        const weekAgo = new Date(today)
        weekAgo.setDate(today.getDate() - 7)

        const formatDate = (d: Date) => d.toISOString().split("T")[0]
        const start_date = formatDate(weekAgo)
        const end_date = formatDate(today)

        const perPage = 100
        const allOrders: OrderSummary[] = []
        let page = 1

        console.log(`🗓️ Buscando pedidos de ${start_date} até ${end_date}`)

        while (true) {
          const url =
            `${import.meta.env.VITE_CARDAPIO_API}/api/partner/v1/orders/history` +
            `?start_date=${start_date}&end_date=${end_date}&page=${page}&per_page=${perPage}`

          console.log("🔄 Buscando página", page)

          const res = await fetch(url, {
            headers: { "X-API-KEY": import.meta.env.VITE_CARDAPIO_TOKEN! },
          })

          if (!res.ok) throw new Error(`Erro ${res.status}`)
          const data = await res.json()

          console.log("📦 Dados brutos da página:", data)
          const pageOrders: OrderSummary[] = (data.orders || []).filter(
            (o: OrderSummary) => o.status !== "closed" && o.status !== "canceled"// 🔥 remove fechados antes de detalhar
          )

          const pagination = data.pagination

          console.log(`📦 Página ${page} retornou ${pageOrders.length} pedidos válidos`)

          allOrders.push(...pageOrders)
          if (pagination && page >= pagination.total_pages) break

          page++
          await new Promise((r) => setTimeout(r, 250)) // leve pausa
        }

        const detailedOrders: PanelOrder[] = []

        for (const order of allOrders) {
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

          const isTargetDate =
            (scheduled && scheduled === targetDate) ||
            (!scheduled && created === targetDate)

          const isActiveStatus =
            status === "Aguardando" ||
            status === "Em Produção" ||
            status === "Agendado"

          if (!isTargetDate || !isActiveStatus) continue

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
        }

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

        setOrders(detailedOrders)
      } catch (err) {
        console.error("❌ Erro no fetchOrders:", err)
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()
    const interval = setInterval(fetchOrders, 600_000)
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
    case "ready":
    case "released":
      return "Em Produção"
    case "closed":
      return "Finalizado"
    case "scheduled_confirmed":
      return "Agendado"
    default:
      return "Aguardando"
  }
}

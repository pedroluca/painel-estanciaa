import { useEffect, useState } from "react"
import type { OrderDetail, OrderSummary } from "../types/orders"
import { useCatalog } from "./useCatalog"
import type { Order as PanelOrder } from "../components/order-card"

export function useOrders(customDate?: string) { // 👈 aceita data opcional (YYYY-MM-DD)
  const [orders, setOrders] = useState<PanelOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { catalog } = useCatalog()

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_CARDAPIO_API}/api/partner/v1/orders`, {
          headers: { "X-API-KEY": import.meta.env.VITE_CARDAPIO_TOKEN! },
        })
        if (!res.ok) throw new Error(`Erro ${res.status}`)
        const ordersList: OrderSummary[] = await res.json()

        // 🧠 Se foi passada uma data customizada, usa ela, senão usa a de hoje
        let targetDate: string

        if (customDate) {
          // ✅ Corrige o fuso manualmente (cria a data local sem deslocar UTC)
          const [year, month, day] = customDate.split("-").map(Number)
          const localDate = new Date(year, month - 1, day)
          targetDate = localDate.toLocaleDateString("pt-BR")
        } else {
          targetDate = new Date().toLocaleDateString("pt-BR")
        }

        const detailedOrders: PanelOrder[] = []

        for (const order of ordersList) {
          const detailRes = await fetch(
            `${import.meta.env.VITE_CARDAPIO_API}/api/partner/v1/orders/${order.id}`,
            { headers: { "X-API-KEY": import.meta.env.VITE_CARDAPIO_TOKEN! } }
          )
          if (!detailRes.ok) continue
          const detail: OrderDetail = await detailRes.json()

          // --- 🧠 STATUS e DATA ---
          const status = convertStatus(detail.status)
          const scheduled = detail.schedule?.scheduled_date_time_start
            ? new Date(detail.schedule.scheduled_date_time_start).toLocaleDateString("pt-BR")
            : null
          const created = new Date(detail.created_at).toLocaleDateString("pt-BR")

          const isTargetDate =
            (scheduled && scheduled === targetDate) ||
            (!scheduled && created === targetDate)

          const isActiveStatus =
            status === "Aguardando" || status === "Em Produção" || status === "Agendado"

          if (!isTargetDate || !isActiveStatus) continue

          // --- Itens com imagens ---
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
            image: items[0]?.image || "https://placehold.co/200x200?text=Sem+Imagem",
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

        // 🧾 Ordenação apenas pelo horário, considerando data agendada ou criada
        detailedOrders.sort((a, b) => {
          // Pega a data base (agendada ou criada)
          const [aDateStr, bDateStr] = [a.scheduledDate || a.date, b.scheduledDate || b.date]
          const [aDay, aMonth, aYear] = aDateStr.split("/").map(Number)
          const [bDay, bMonth, bYear] = bDateStr.split("/").map(Number)

          // Pega hora e minuto
          const [aHour, aMin] = a.time.split(":").map(Number)
          const [bHour, bMin] = b.time.split(":").map(Number)

          // Cria objetos Date válidos (no fuso local)
          const aDate = new Date(aYear, aMonth - 1, aDay, aHour, aMin)
          const bDate = new Date(bYear, bMonth - 1, bDay, bHour, bMin)

          return aDate.getTime() - bDate.getTime()
        })

        setOrders(detailedOrders)
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()
  }, [catalog, customDate]) // 👈 refaz busca quando mudar data

  return { orders, loading, error }
}

// Converter status da API → texto do painel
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

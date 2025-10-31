import { useState } from "react"
import { OrderCard, type Order } from "../components/order-card"
import { OrderDetailsModal } from "../components/order-details-modal"
import { useOrders } from "../hooks/useOrders"

export function Panel() {
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10) // formato YYYY-MM-DD
  )

  const { orders, loading, error } = useOrders(selectedDate)
  const [selected, setSelected] = useState<Order | null>(null)

  if (loading)
    return <div className="text-gray-400 text-center mt-10">Carregando pedidos...</div>
  if (error)
    return <div className="text-red-400 text-center mt-10">Erro: {error}</div>

  const morning = orders.filter((o) => parseInt(o.time.split(":")[0]) < 12)
  const afternoon = orders.filter((o) => parseInt(o.time.split(":")[0]) >= 12)

  const sections = [
    { title: "🌅 Pedidos da Manhã", list: morning },
    { title: "🌇 Pedidos da Tarde", list: afternoon },
  ]

  return (
    <div className="h-screen bg-[#111] text-white flex flex-col items-center py-10 px-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row items-center justify-between w-full max-w-6xl mb-10">
        <h1 className="text-3xl font-semibold text-center sm:text-left mb-4 sm:mb-0">
          Floricultura Estância-A - Painel de Produção
        </h1>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="bg-[#1e1e1e] text-white border border-gray-600 rounded-lg px-4 py-2 text-sm cursor-pointer"
        />
      </div>

      {/* Linhas de pedidos */}
      {sections.map(({ title, list }) => (
        <div key={title} className="w-full mb-5">
          <h2 className="text-xl font-medium text-gray-300 mb-4 flex items-center gap-2 pl-1">
            {title}
          </h2>

          <div className="relative">
            <div
              className="
                flex gap-6 overflow-x-auto scroll-smooth pb-4 px-1
                [&::-webkit-scrollbar]:h-2
                [&::-webkit-scrollbar-thumb]:bg-gray-600
                [&::-webkit-scrollbar-thumb]:rounded-full
              "
            >
              {list.map((o) => (
                <div key={o.id} onClick={() => setSelected(o)} className="shrink-0">
                  <OrderCard {...o} size="large" />
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}

      <OrderDetailsModal order={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

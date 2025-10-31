import { useState } from "react"
import { OrderCard, type Order } from "../components/order-card"
import { OrderDetailsModal } from "../components/order-details-modal"
import { useOrders } from "../hooks/useOrders"

export function Panel() {
  const { orders, loading, error } = useOrders()
  const [selected, setSelected] = useState<Order | null>(null) // 👈 sem any, tipado certinho

  if (loading)
    return (
      <div className="text-gray-400 text-center mt-10">
        Carregando pedidos...
      </div>
    )

  if (error)
    return (
      <div className="text-red-400 text-center mt-10">
        Erro: {error}
      </div>
    )

  const morning: Order[] = orders.filter(
    (o) => parseInt(o.time.split(":")[0]) < 12
  )
  const afternoon: Order[] = orders.filter(
    (o) => parseInt(o.time.split(":")[0]) >= 12
  )

  const sections: { title: string; list: Order[] }[] = [
    { title: "🌅 Pedidos da Manhã", list: morning },
    { title: "🌇 Pedidos da Tarde", list: afternoon },
  ]

  return (
    <div className="max-h-screen bg-[#111] text-white flex flex-col items-center py-10 px-6">
      <h1 className="text-3xl font-semibold mb-10 text-center">
        Floricultura Estância-A - Painel de Produção
      </h1>

      {sections.map(({ title, list }) => (
        <div key={title} className="w-full mb-5">
          <h2 className="text-xl font-medium text-gray-300 mb-4 flex items-center gap-2 pl-1">
            {title}
          </h2>

          <div className="relative">
            {/* Área rolável */}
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

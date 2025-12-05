const ORDERS = [
  {
    id: "order-1",
    symbol: "SOL-PERP",
    side: "Long",
    type: "Limit",
    price: 165.2,
    size: 5,
    status: "Open",
    placedAt: "2025-05-02T12:22:00Z"
  }
];

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Orders</p>
        <h1 className="text-2xl font-semibold">Open + History</h1>
      </header>
      <div className="rounded-2xl border border-border/60 bg-panel/60">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-panel/70 text-xs uppercase tracking-[0.3em] text-muted-foreground sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-left">Symbol</th>
                <th className="px-4 py-3 text-left">Side</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">Size</th>
                <th className="px-4 py-3 text-right">Status</th>
                <th className="px-4 py-3 text-right">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {ORDERS.map((order) => (
                <tr key={order.id}>
                  <td className="px-4 py-4 font-semibold">{order.symbol}</td>
                  <td className="px-4 py-4">{order.side}</td>
                  <td className="px-4 py-4">{order.type}</td>
                  <td className="px-4 py-4 text-right">{order.price.toFixed(2)}</td>
                  <td className="px-4 py-4 text-right">{order.size}</td>
                  <td className="px-4 py-4 text-right">{order.status}</td>
                  <td className="px-4 py-4 text-right">{new Date(order.placedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

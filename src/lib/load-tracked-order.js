/**
 * Fetch a single order by id/orderNumber via the scoped public lookup endpoint
 * and normalize it for the OrderTracking & DigitalReceipt views.
 */
export async function fetchTrackedOrderById(targetId) {
  if (!targetId) return null;
  try {
    const res = await fetch(`/api/orders?id=${encodeURIComponent(targetId)}`);
    if (!res.ok) return null;
    const matched = await res.json();
    if (!matched || !matched.status) return null;

    return {
      id: matched.id,
      orderNumber: matched.orderNumber || matched.id,
      ticketNumber: matched.ticketNumber || "",
      tableNumber: matched.tableNumber || "",
      customerName: matched.customerName || "Pelanggan",
      orderMode: matched.orderType || matched.orderMode || "",
      status: matched.status?.toLowerCase() || "pending",
      paymentStatus: matched.paymentStatus?.toLowerCase() || "pending",
      paymentMethod: matched.paymentMethod?.toLowerCase() || "cash",
      subtotal: Number(matched.subtotal ?? matched.totalAmount ?? 0),
      pb1Tax: Number(matched.taxAmount ?? 0),
      totalAmount: Number(matched.totalAmount ?? 0),
      items: Array.isArray(matched.items) ? matched.items : [],
      notes: matched.notes || "",
      createdAt: matched.createdAt || "",
    };
  } catch {
    return null;
  }
}

import { proxyToBackend } from "@/lib/backend-proxy";

export const dynamic = "force-dynamic";

export function PATCH(request, { params }) {
  return proxyToBackend(request, `agendas/${params.id}`);
}

export function DELETE(request, { params }) {
  return proxyToBackend(request, `agendas/${params.id}`);
}

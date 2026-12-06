import { proxyToBackend } from "@/lib/backend-proxy";

export const dynamic = "force-dynamic";

export function POST(request) {
  return proxyToBackend(request, "reports/simulation");
}

export function DELETE(request) {
  return proxyToBackend(request, "reports/simulation");
}

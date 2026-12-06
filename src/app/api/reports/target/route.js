import { proxyToBackend } from "@/lib/backend-proxy";

export const dynamic = "force-dynamic";

export function PATCH(request) {
  return proxyToBackend(request, "reports/target");
}

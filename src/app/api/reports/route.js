import { proxyToBackend } from "@/lib/backend-proxy";

export const dynamic = "force-dynamic";

export function GET(request) {
  return proxyToBackend(request, "reports");
}

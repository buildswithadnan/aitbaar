import { requireHost } from "@/lib/auth/authorization";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { revokeCertificate } from "@/server/services/certificate.service";

export async function POST(req: Request, ctx: { params: Promise<{ certificateId: string }> }) {
  try {
    assertSameOrigin(req);
    const { certificateId } = await ctx.params;
    const user = await requireHost();
    const body = (await req.json().catch(() => ({}))) as { reason?: string };
    const cert = await revokeCertificate(user, certificateId, body.reason);
    return Response.json({ certificateId: cert.certificateId, status: cert.status });
  } catch (error) {
    return toErrorResponse(error);
  }
}

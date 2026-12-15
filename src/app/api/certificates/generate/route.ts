import { z } from "zod";
import { requireParticipant } from "@/lib/auth/participant-session";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { generateCertificate } from "@/server/services/certificate.service";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const participant = await requireParticipant();
    const body = z.object({ eventId: z.string().min(1) }).safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError("INVALID_INPUT", "Invalid request.");
    await enforceRateLimit(RATE_LIMITS.certificateGenerate, participant.id);
    const { certificate, created } = await generateCertificate({ participantId: participant.id, eventId: body.data.eventId });
    return Response.json(
      { certificateId: certificate.certificateId, status: certificate.status, issuedAt: certificate.issuedAt, created },
      { status: created ? 201 : 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}

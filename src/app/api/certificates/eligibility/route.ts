import { z } from "zod";
import { requireParticipant } from "@/lib/auth/participant-session";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkCertificateEligibility, getEligibleEvents } from "@/server/services/certificate.service";

/** The participant always comes from the verified session, never from the request body. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const participant = await requireParticipant();
    const body = z.object({ eventId: z.string().optional() }).safeParse(await req.json().catch(() => ({})));
    if (!body.success) throw new AppError("INVALID_INPUT", "Invalid request.");
    if (body.data.eventId) {
      const result = await checkCertificateEligibility({ participantId: participant.id, eventId: body.data.eventId });
      return Response.json({ eligible: result.eligible });
    }
    return Response.json({ events: await getEligibleEvents(participant.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

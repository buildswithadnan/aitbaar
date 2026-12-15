import { requireEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { toErrorResponse } from "@/lib/errors";
import { exportParticipantsCsv } from "@/server/services/participant.service";

export async function GET(_req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await ctx.params;
    const user = await requireEventAccess(eventId);
    const [csv, event] = await Promise.all([
      exportParticipantsCsv(user, eventId),
      db.event.findUniqueOrThrow({ where: { id: eventId }, select: { slug: true } }),
    ]);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${event.slug}-participants.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

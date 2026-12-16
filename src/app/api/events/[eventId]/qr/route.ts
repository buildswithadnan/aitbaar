import { requireEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { toErrorResponse } from "@/lib/errors";
import { attendanceUrl, eventPublicUrl, qrPngBuffer } from "@/lib/qr";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";

/**
 * QR codes for an event, for organizers only.
 *   default       → the check-in link (secret attendance token)
 *   ?for=page     → the event's public page
 */
export async function GET(req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await ctx.params;
    await requireEventAccess(eventId);
    const event = await db.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { attendanceToken: true, slug: true, createdBy: { select: { id: true, name: true } } },
    });
    const forPage = new URL(req.url).searchParams.get("for") === "page";
    let target: string;
    if (forPage) {
      const profile = await ensureOrganizerProfile(event.createdBy);
      target = eventPublicUrl(profile.slug, event.slug);
    } else {
      target = attendanceUrl(event.attendanceToken);
    }
    const png = await qrPngBuffer(target, 1024);
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${forPage ? "page" : "check-in"}-${event.slug}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

import { requireEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { toErrorResponse } from "@/lib/errors";
import { attendanceUrl, qrPngBuffer } from "@/lib/qr";

export async function GET(_req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await ctx.params;
    await requireEventAccess(eventId);
    const event = await db.event.findUniqueOrThrow({ where: { id: eventId }, select: { attendanceToken: true, slug: true } });
    const png = await qrPngBuffer(attendanceUrl(event.attendanceToken), 1024);
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="attendance-${event.slug}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

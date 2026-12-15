import { getStorage } from "@/lib/storage";

/** Serves certificate template backgrounds only (no participant data). Certificates use their own gated route. */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  const objectKey = key.join("/");
  if (!/^certificate-templates\/[A-Za-z0-9._-]+$/.test(objectKey)) {
    return new Response("Not found", { status: 404 });
  }
  const file = await getStorage().get(objectKey);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

import { htmlPreviewResponse } from "@/lib/htmlPreview";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; path: string[] }> },
) {
  try {
    const { id, path } = await params;
    return await htmlPreviewResponse(request, id, path);
  } catch {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}

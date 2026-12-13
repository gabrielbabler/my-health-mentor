import { NextRequest, NextResponse } from "next/server";
import { handleRouteError, withMember } from "@/lib/api";
import { getOwnedPhotoBytes } from "@/lib/services/photos";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ photoId: string }> }
) {
  return withMember(async (member) => {
    const { photoId } = await context.params;
    const isDownload = request.nextUrl.searchParams.get("download") === "1";

    try {
      const { bytes, angleLabel } = await getOwnedPhotoBytes(
        member.id,
        photoId
      );
      const safeLabel = (angleLabel ?? "progresso")
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "");

      return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, max-age=3600",
          "Content-Disposition": isDownload
            ? `attachment; filename="evolucao-${safeLabel}-${photoId.slice(0, 8)}.webp"`
            : "inline",
        },
      });
    } catch (error) {
      return handleRouteError(error, "Erro ao carregar foto.");
    }
  });
}

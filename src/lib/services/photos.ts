import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { progressPhotos } from "@/db/schema";
import { ServiceError } from "@/lib/api";

const MAX_PHOTO_DIMENSION = 1600;
const MAX_PHOTO_BYTES = 15 * 1024 * 1024; // 15 MB upload limit

export function getPhotosRootDir(): string {
  const configured = process.env.PHOTOS_DIR?.trim();
  return path.resolve(configured || path.join(process.cwd(), "data", "photos"));
}

function resolveSafePhotoPath(relativeStoragePath: string): string {
  const root = getPhotosRootDir();
  const resolved = path.resolve(root, relativeStoragePath);
  if (!resolved.startsWith(root + path.sep)) {
    throw new ServiceError(400, "Caminho de foto inválido.");
  }
  return resolved;
}

/**
 * Sanitizes an uploaded progress photo with sharp (auto-orient, resize max 1600px,
 * convert to WebP, strip EXIF/GPS metadata) and stores it strictly on the local
 * persistent volume — never under public/ and never sent to external cloud APIs.
 */
export async function sanitizeAndSaveProgressPhoto(params: {
  memberId: string;
  checkinId: string;
  inputBytes: Buffer | Uint8Array;
  angleLabel?: string | null;
}) {
  const buffer = Buffer.from(params.inputBytes);
  if (buffer.length === 0) {
    throw new ServiceError(400, "Arquivo de imagem vazio.");
  }
  if (buffer.length > MAX_PHOTO_BYTES) {
    throw new ServiceError(400, "Cada foto deve ter no máximo 15 MB.");
  }

  let processed: {
    data: Buffer;
    info: { width: number; height: number; size: number };
  };

  try {
    processed = await sharp(buffer)
      .rotate() // Apply EXIF orientation before stripping metadata
      .resize({
        width: MAX_PHOTO_DIMENSION,
        height: MAX_PHOTO_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ServiceError(
      400,
      "Formato de imagem inválido. Envie JPEG, PNG ou WebP."
    );
  }

  const photoId = crypto.randomUUID();
  const relativePath = path.join(
    params.memberId,
    params.checkinId,
    `${photoId}.webp`
  );
  const fullPath = resolveSafePhotoPath(relativePath);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, processed.data);

  const [record] = await db
    .insert(progressPhotos)
    .values({
      id: photoId,
      memberId: params.memberId,
      checkinId: params.checkinId,
      angleLabel: params.angleLabel ?? null,
      storagePath: relativePath,
      width: processed.info.width,
      height: processed.info.height,
      sizeBytes: processed.info.size,
    })
    .returning();

  return {
    id: record.id,
    checkinId: record.checkinId,
    angleLabel: record.angleLabel,
    width: record.width,
    height: record.height,
    sizeBytes: record.sizeBytes,
    url: `/api/photos/${record.id}`,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function getOwnedPhotoBytes(
  memberId: string,
  photoId: string
): Promise<{ bytes: Buffer; angleLabel: string | null }> {
  const [record] = await db
    .select()
    .from(progressPhotos)
    .where(
      and(
        eq(progressPhotos.id, photoId),
        eq(progressPhotos.memberId, memberId)
      )
    )
    .limit(1);

  if (!record) {
    throw new ServiceError(404, "Foto não encontrada.");
  }

  const fullPath = resolveSafePhotoPath(record.storagePath);
  try {
    const bytes = await fs.readFile(fullPath);
    return { bytes, angleLabel: record.angleLabel };
  } catch {
    throw new ServiceError(404, "Arquivo de foto indisponível no disco.");
  }
}

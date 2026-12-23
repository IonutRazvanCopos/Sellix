import { randomUUID } from 'crypto';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import { UploadedFile } from 'express-fileupload';

export function imageExtension(file: UploadedFile): string | null {
  if (file.truncated || file.size <= 0 || file.size > 5 * 1024 * 1024) return null;
  const bytes = file.data;
  if (file.mimetype === 'image/jpeg' && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (file.mimetype === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png';
  if (file.mimetype === 'image/webp' && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

export async function saveImage(file: UploadedFile): Promise<string> {
  const ext = imageExtension(file);
  if (!ext) throw new Error('Unsupported image');
  const dir = join(process.cwd(), 'public', 'uploads');
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await file.mv(join(dir, name));
  return `/uploads/${name}`;
}

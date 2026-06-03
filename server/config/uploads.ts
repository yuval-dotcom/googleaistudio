import os from 'os';
import path from 'path';

export function getUploadsDir() {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'uploads');
  }
  return path.resolve(process.cwd(), 'uploads');
}

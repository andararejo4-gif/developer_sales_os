import fsSync from 'node:fs';
import path from 'node:path';

export const APK_DOWNLOAD_PATHS = new Set([
  '/download/DeveloperSalesOS.apk',
  '/downloads/devsalesos.apk',
  '/downloads/DeveloperSalesOS.apk',
]);

export function isApkDownloadRequest(pathname: string): boolean {
  return pathname === '/download' || pathname === '/downloads' || pathname.startsWith('/download/') || pathname.startsWith('/downloads/');
}

export function resolveApkFilePath(): string | null {
  const candidates = [
    process.env.APK_DOWNLOAD_DIR ? path.resolve(process.env.APK_DOWNLOAD_DIR, 'DeveloperSalesOS.apk') : '',
    '/var/www/devsalesos-downloads/DeveloperSalesOS.apk',
    path.resolve(process.cwd(), 'public', 'download', 'DeveloperSalesOS.apk'),
    path.resolve(process.cwd(), 'dist', 'download', 'DeveloperSalesOS.apk'),
  ].filter(Boolean);

  for (const filePath of candidates) {
    if (fsSync.existsSync(filePath) && fsSync.statSync(filePath).isFile()) return filePath;
  }
  return null;
}

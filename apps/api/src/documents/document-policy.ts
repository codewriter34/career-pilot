export type UploadFormat = 'PDF' | 'DOCX';

const PDF = 'application/pdf';
const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_BYTES = 10 * 1024 * 1024;

export function kindForNewUpload(hasMaster: boolean): 'master' | 'upload' {
  return hasMaster ? 'upload' : 'master';
}

export function inspectUpload(file: {
  originalname: string;
  mimetype: string;
  size: number;
}):
  | { ok: true; format: UploadFormat; mimeType: string }
  | { ok: false; message: string } {
  if (!file.originalname.trim()) {
    return { ok: false, message: 'The file needs a name.' };
  }
  if (file.size <= 0) {
    return { ok: false, message: 'The file is empty.' };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, message: 'File must be 10 MB or smaller.' };
  }

  const name = file.originalname.toLowerCase();
  const mime = file.mimetype.toLowerCase();
  const loose = mime === '' || mime === 'application/octet-stream';

  if (name.endsWith('.pdf') && (mime === PDF || loose)) {
    return { ok: true, format: 'PDF', mimeType: PDF };
  }
  if (
    name.endsWith('.docx') &&
    (mime === DOCX || mime === 'application/zip' || loose)
  ) {
    return { ok: true, format: 'DOCX', mimeType: DOCX };
  }
  return { ok: false, message: 'Upload a PDF or DOCX file.' };
}

export function safeDownloadName(name: string) {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[\s._]+/, '');
  return (cleaned || 'cv').slice(0, 180);
}

import {
  inspectUpload,
  kindForNewUpload,
  safeDownloadName,
} from './document-policy';

describe('CV upload policy', () => {
  it('stores the first file as the master and later files separately', () => {
    expect(kindForNewUpload(false)).toBe('master');
    expect(kindForNewUpload(true)).toBe('upload');
  });

  it('accepts pdf and docx, including a generic browser mime type', () => {
    expect(
      inspectUpload({
        originalname: 'Jordan Hale.pdf',
        mimetype: 'application/pdf',
        size: 1200,
      }).ok,
    ).toBe(true);
    expect(
      inspectUpload({
        originalname: 'cv.docx',
        mimetype: 'application/octet-stream',
        size: 1200,
      }),
    ).toMatchObject({ ok: true, format: 'DOCX' });
  });

  it('rejects other file types and oversized files', () => {
    expect(
      inspectUpload({
        originalname: 'notes.exe',
        mimetype: 'application/octet-stream',
        size: 1200,
      }),
    ).toEqual({ ok: false, message: 'Upload a PDF or DOCX file.' });
    expect(
      inspectUpload({
        originalname: 'cv.pdf',
        mimetype: 'application/pdf',
        size: 10 * 1024 * 1024 + 1,
      }).ok,
    ).toBe(false);
  });

  it('keeps a download name free of path characters', () => {
    expect(safeDownloadName('../My CV?.pdf')).toBe('My_CV_.pdf');
  });
});

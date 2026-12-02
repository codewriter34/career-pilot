export async function textFromCv(buffer: Buffer, format: 'PDF' | 'DOCX') {
  if (format === 'DOCX') {
    const mammoth = (await import('mammoth')) as unknown as {
      extractRawText: (input: { buffer: Buffer }) => Promise<{ value: string }>;
    };
    const result = await mammoth.extractRawText({ buffer });
    return result.value ?? '';
  }
  const { extractText } = await import('unpdf');
  const extracted = await extractText(new Uint8Array(buffer), { mergePages: true });
  return extracted.text;
}

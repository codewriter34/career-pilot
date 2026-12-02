const replacements: Record<string, string> = {
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '-',
  '\u2013': '-',
  '\u2014': '-',
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2022': '-',
  '\u00b7': '-',
  '\u2026': '...',
  '\u00a0': ' ',
};

export function sanitizePdfText(value: string): string {
  let out = '';
  for (const char of value) {
    if (char === '\n' || char === '\r' || char === '\t') {
      out += char;
      continue;
    }
    if (replacements[char]) {
      out += replacements[char];
      continue;
    }
    const code = char.codePointAt(0) ?? 0;
    if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) out += char;
    else out += '?';
  }
  return out;
}

function pdfString(value: string): string {
  return `(${value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')})`;
}

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const paragraph = raw.trim();
    if (!paragraph) {
      lines.push('');
      continue;
    }
    let rest = paragraph;
    while (rest.length > width) {
      let cut = rest.lastIndexOf(' ', width);
      if (cut <= 0) cut = width;
      lines.push(rest.slice(0, cut).trimEnd());
      rest = rest.slice(cut).trimStart();
    }
    lines.push(rest);
  }
  return lines;
}

export type ResumePdf = {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  experience: { title: string; company: string; dates: string; summary: string }[];
  education: { credential: string; school: string; year: string }[];
  projects: { name: string; summary: string }[];
  workAuthorization: string;
  locationConstraints: string;
};

export function fileBase(name: string) {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'CV';
}

export function cvFileName(name: string) {
  return `${fileBase(name)}.pdf`;
}

export function letterFileName(name: string) {
  return `${fileBase(name)}-Cover-Letter.pdf`;
}

export function skillsForPosting(skills: string[], posting: string) {
  return skills
    .map((skill, index) => ({
      skill,
      index,
      hit: skillMentioned(skill, posting) ? 1 : 0,
    }))
    .sort((left, right) => right.hit - left.hit || left.index - right.index)
    .map((item) => item.skill);
}

function skillMentioned(skill: string, posting: string) {
  const needle = skill.trim();
  if (needle.length < 2) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i').test(posting);
}

type Draw =
  | { kind: 'text'; x: number; y: number; font: 'F1' | 'F2'; size: number; color: string; text: string }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; color: string }
  | { kind: 'rule'; x1: number; x2: number; y: number; color: string };

const seekBlue = '0.043 0.294 0.576';
const seekGray = '0.455 0.455 0.455';
const seekInk = '0 0 0';

function charsFor(size: number, width: number, bold: boolean) {
  return Math.max(12, Math.floor(width / (size * (bold ? 0.56 : 0.5))));
}

type Block = {
  text: string;
  font: 'F1' | 'F2';
  size: number;
  color: string;
  gap: number;
  bullet: boolean;
  rule: boolean;
};

function sectionTitle(title: string): Block {
  return { text: title, font: 'F2', size: 12, color: seekBlue, gap: 18, bullet: false, rule: true };
}

function pushLines(
  blocks: Block[],
  text: string,
  width: number,
  style: Omit<Block, 'text'>,
) {
  const clean = sanitizePdfText(text.trim());
  if (!clean) return;
  const lines = wrap(clean, charsFor(style.size, width - (style.bullet ? 14 : 0), style.font === 'F2'));
  lines.forEach((line, index) => {
    blocks.push({
      ...style,
      text: line,
      gap: index === 0 ? style.gap : style.size + 3,
      bullet: style.bullet && index === 0,
      rule: style.rule && index === 0,
    });
  });
}

function skillBlocks(skills: string[], width: number): Block[] {
  const blocks = [sectionTitle('Key skills')];
  for (const skill of skills) {
    pushLines(blocks, skill, width, {
      font: 'F1',
      size: 10,
      color: seekInk,
      gap: 14,
      bullet: true,
      rule: false,
    });
  }
  return blocks;
}

function educationBlocks(
  education: ResumePdf['education'],
  width: number,
): Block[] {
  const blocks = [sectionTitle('Education')];
  for (const item of education) {
    pushLines(blocks, item.credential, width, {
      font: 'F2',
      size: 10,
      color: seekInk,
      gap: 15,
      bullet: false,
      rule: false,
    });
    pushLines(blocks, item.school, width, {
      font: 'F1',
      size: 10,
      color: seekInk,
      gap: 13,
      bullet: false,
      rule: false,
    });
    pushLines(blocks, item.year, width, {
      font: 'F1',
      size: 9,
      color: seekGray,
      gap: 12,
      bullet: false,
      rule: false,
    });
  }
  return blocks;
}

function historyBlocks(
  title: string,
  entries: { heading: string; meta: string; body: string }[],
  width: number,
): Block[] {
  const blocks = [sectionTitle(title)];
  for (const entry of entries) {
    pushLines(blocks, entry.heading, width, {
      font: 'F2',
      size: 11,
      color: seekInk,
      gap: 16,
      bullet: false,
      rule: false,
    });
    pushLines(blocks, entry.meta, width, {
      font: 'F1',
      size: 9,
      color: seekGray,
      gap: 12,
      bullet: false,
      rule: false,
    });
    pushLines(blocks, entry.body, width, {
      font: 'F1',
      size: 10,
      color: seekInk,
      gap: 13,
      bullet: false,
      rule: false,
    });
    blocks.push({ text: '', font: 'F1', size: 6, color: seekInk, gap: 6, bullet: false, rule: false });
  }
  return blocks;
}

function placeBlocks(blocks: Block[], x: number, width: number, top: number, bottom: number): Draw[][] {
  const pages: Draw[][] = [[]];
  let y = top;
  for (const block of blocks) {
    if (!block.text) {
      y -= block.gap;
      continue;
    }
    if (y - block.gap < bottom && pages[pages.length - 1].length > 0) {
      pages.push([]);
      y = 750;
    }
    y -= block.gap;
    const textX = block.bullet ? x + 12 : x;
    pages[pages.length - 1].push({
      kind: 'text',
      x: textX,
      y,
      font: block.font,
      size: block.size,
      color: block.color,
      text: block.bullet ? block.text.replace(/^[-•]\s*/, '') : block.text,
    });
    if (block.bullet) {
      pages[pages.length - 1].push({
        kind: 'rect',
        x: x + 1,
        y: y + 2,
        w: 3,
        h: 3,
        color: seekBlue,
      });
    }
    if (block.rule) {
      pages[pages.length - 1].push({
        kind: 'rule',
        x1: x,
        x2: x + width,
        y: y - 3,
        color: seekBlue,
      });
      y -= 4;
    }
  }
  return pages;
}

export function renderResumePdf(resume: ResumePdf): Buffer {
  const leftWidth = 168;
  const rightWidth = 328;
  const left: Block[] = [];
  const right: Block[] = [];
  if (resume.skills.length > 0) left.push(...skillBlocks(resume.skills, leftWidth));
  if (resume.education.length > 0) left.push(...educationBlocks(resume.education, leftWidth));
  left.push(sectionTitle('References'), {
    text: 'Available upon request',
    font: 'F1',
    size: 10,
    color: seekInk,
    gap: 14,
    bullet: false,
    rule: false,
  });
  if (resume.summary.trim()) {
    right.push(sectionTitle('Summary'));
    pushLines(right, resume.summary, rightWidth, {
      font: 'F1',
      size: 10,
      color: seekInk,
      gap: 14,
      bullet: false,
      rule: false,
    });
  }
  if (resume.experience.length > 0) {
    right.push(
      ...historyBlocks(
        'Career history',
        resume.experience.map((role) => ({
          heading: [role.title.trim(), role.company.trim()].filter(Boolean).join(' at '),
          meta: role.dates.trim(),
          body: role.summary.trim(),
        })),
        rightWidth,
      ),
    );
  }
  if (resume.projects.length > 0) {
    right.push(
      ...historyBlocks(
        'Projects',
        resume.projects.map((project) => ({
          heading: project.name.trim(),
          meta: '',
          body: project.summary.trim(),
        })),
        rightWidth,
      ),
    );
  }

  const leftSplit = takePage(left, 674, 48);
  const rightSplit = takePage(right, 674, 48);
  const first = [
    ...headerDraws(resume),
    ...(placeBlocks(leftSplit.page, 40, leftWidth, 674, 48)[0] ?? []),
    ...(placeBlocks(rightSplit.page, 228, rightWidth, 674, 48)[0] ?? []),
  ];
  const overflow = [...leftSplit.rest, ...rightSplit.rest];
  const more = overflow.length > 0 ? placeBlocks(overflow, 40, 532, 742, 48) : [];
  const continued = sanitizePdfText(resume.name.trim() || 'CV');
  const streams = [
    paintDraws(first),
    ...more.map((page) =>
      paintDraws([
        { kind: 'rect', x: 0, y: 756, w: 612, h: 36, color: seekBlue },
        { kind: 'text', x: 40, y: 770, font: 'F2', size: 12, color: '1 1 1', text: continued },
        ...page,
      ]),
    ),
  ];
  return pdfFromStreams(streams, resume.name.trim() || 'CV', true);
}

function takePage(blocks: Block[], top: number, bottom: number) {
  let y = top;
  let index = 0;
  for (; index < blocks.length; index += 1) {
    const block = blocks[index];
    const need = (block.text ? block.gap : block.gap) + (block.rule ? 4 : 0);
    if (y - need < bottom && index > 0) break;
    y -= need;
  }
  return { page: blocks.slice(0, index), rest: blocks.slice(index) };
}

function headerDraws(resume: ResumePdf): Draw[] {
  const draws: Draw[] = [
    { kind: 'rect', x: 0, y: 714, w: 612, h: 78, color: seekBlue },
  ];
  const name = sanitizePdfText(resume.name.trim() || 'CV');
  wrap(name, charsFor(22, 520, true)).forEach((line, index) => {
    draws.push({
      kind: 'text',
      x: 40,
      y: 758 - index * 24,
      font: 'F2',
      size: 22,
      color: '1 1 1',
      text: line,
    });
  });
  const parts = [resume.email, resume.phone, resume.location]
    .map((item) => sanitizePdfText(item.trim()))
    .filter(Boolean);
  const headline = sanitizePdfText(resume.headline.trim());
  const limit = charsFor(10, 530, false);
  let contact = parts.join('   |   ');
  if (headline && `${contact}   |   ${headline}`.trim().length <= limit) {
    contact = contact ? `${contact}   |   ${headline}` : headline;
  }
  wrap(contact, limit)
    .filter(Boolean)
    .slice(0, 2)
    .forEach((line, index) => {
      draws.push({
        kind: 'text',
        x: 40,
        y: 728 - index * 13,
        font: 'F1',
        size: 10,
        color: '1 1 1',
        text: line,
      });
    });
  return draws;
}

function paintDraws(draws: Draw[]) {
  const commands: string[] = [];
  for (const draw of draws) {
    if (draw.kind === 'rect') {
      commands.push(`${draw.color} rg`, `${draw.x} ${draw.y} ${draw.w} ${draw.h} re`, 'f');
    } else if (draw.kind === 'rule') {
      commands.push(`${draw.color} RG`, '0.8 w', `${draw.x1} ${draw.y} m`, `${draw.x2} ${draw.y} l`, 'S');
    } else if (draw.text) {
      commands.push(
        `${draw.color} rg`,
        'BT',
        `/${draw.font} ${draw.size} Tf`,
        `1 0 0 1 ${draw.x} ${draw.y.toFixed(2)} Tm`,
        `${pdfString(draw.text)} Tj`,
        'ET',
      );
    }
  }
  return commands.join('\n');
}

function pdfFromStreams(streams: string[], title: string, bold: boolean): Buffer {
  const pageObject = (index: number) => (bold ? 6 : 4) + index * 2;
  const contentObject = (index: number) => pageObject(index) + 1;
  const kids = streams.map((_, index) => `${pageObject(index)} 0 R`).join(' ');
  const safeTitle = pdfString(sanitizePdfText(title).slice(0, 120));
  const bodies = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kids}] /Count ${streams.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  if (bold) {
    bodies.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    bodies.push(`<< /Title ${safeTitle} /Creator (CareerPilot) >>`);
  }
  streams.forEach((stream, index) => {
    const font = bold ? '/F1 3 0 R /F2 4 0 R' : '/F1 3 0 R';
    bodies.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObject(index)} 0 R /Resources << /Font << ${font} >> >> >>`,
    );
    bodies.push(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
  });
  let output = Buffer.from('%PDF-1.4\n', 'latin1');
  const offsets = [0];
  bodies.forEach((body, index) => {
    offsets.push(output.length);
    output = Buffer.concat([output, Buffer.from(`${index + 1} 0 obj\n${body}\nendobj\n`, 'latin1')]);
  });
  const xrefAt = output.length;
  let xref = `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  const info = bold ? ' /Info 5 0 R' : '';
  xref += `trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R${info} >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.concat([output, Buffer.from(xref, 'latin1')]);
}

export function renderTextPdf(input: { heading: string; subtitle: string; body: string }): Buffer {
  const heading = wrap(sanitizePdfText(input.heading), 88);
  const subtitle = wrap(sanitizePdfText(input.subtitle), 88);
  const body = wrap(sanitizePdfText(input.body), 88);
  const capacity = 46;
  const preface = [...heading, ...subtitle, ''];
  const firstCount = Math.max(capacity - preface.length, 1);
  const pages: string[][] = [[...preface, ...body.slice(0, firstCount)]];
  for (let index = firstCount; index < body.length; index += capacity) {
    pages.push(body.slice(index, index + capacity));
  }

  const pageObject = (index: number) => 4 + index * 2;
  const contentObject = (index: number) => 5 + index * 2;
  const kids = pages.map((_, index) => `${pageObject(index)} 0 R`).join(' ');
  const bodies = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  pages.forEach((lines, index) => {
    const commands = ['BT', '/F1 11 Tf', '54 742 Td'];
    lines.forEach((line, lineIndex) => {
      if (lineIndex > 0) commands.push('0 -15 Td');
      commands.push(`${pdfString(line)} Tj`);
    });
    commands.push('ET');
    const stream = commands.join('\n');
    bodies.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObject(index)} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
    );
    bodies.push(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
  });

  let output = Buffer.from('%PDF-1.4\n', 'latin1');
  const offsets = [0];
  bodies.forEach((body, index) => {
    offsets.push(output.length);
    output = Buffer.concat([output, Buffer.from(`${index + 1} 0 obj\n${body}\nendobj\n`, 'latin1')]);
  });
  const xrefAt = output.length;
  let xref = `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.concat([output, Buffer.from(xref, 'latin1')]);
}

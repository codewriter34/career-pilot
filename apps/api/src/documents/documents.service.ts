import { createHash } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { join, resolve, sep } from 'path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CvKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  inspectUpload,
  kindForNewUpload,
  safeDownloadName,
} from './document-policy';

const storageRoot = resolve(process.cwd(), 'storage');

type UploadFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const documents = await this.prisma.cvDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return documents.map((document) => this.toView(document));
  }

  async add(userId: string, file: UploadFile | undefined) {
    if (!file) throw new BadRequestException('Choose a PDF or DOCX file.');
    const inspected = inspectUpload(file);
    if (!inspected.ok) throw new BadRequestException(inspected.message);

    const masters = await this.prisma.cvDocument.count({
      where: { userId, kind: CvKind.master },
    });
    const kind = kindForNewUpload(masters > 0);
    const extension = inspected.format === 'DOCX' ? '.docx' : '.pdf';
    const created = await this.prisma.cvDocument.create({
      data: {
        userId,
        originalName: file.originalname,
        format: inspected.format,
        kind,
        note:
          kind === 'master'
            ? 'Original file. Later uploads are stored separately and do not replace these bytes.'
            : 'Additional file. The master CV was not modified.',
        storagePath: 'pending',
        mimeType: inspected.mimeType,
        byteSize: file.size,
        checksum: createHash('sha256').update(file.buffer).digest('hex'),
      },
    });

    const relative = [userId, created.id, `original${extension}`].join('/');
    const absolute = this.absolutePath(relative);
    try {
      await mkdir(join(storageRoot, userId, created.id), { recursive: true });
      await writeFile(absolute, file.buffer, { flag: 'wx' });
      return this.toView(
        await this.prisma.cvDocument.update({
          where: { id: created.id },
          data: { storagePath: relative },
        }),
      );
    } catch (error) {
      await this.prisma.cvDocument.delete({ where: { id: created.id } });
      throw error;
    }
  }

  async read(userId: string, id: string) {
    const document = await this.prisma.cvDocument.findFirst({
      where: { id, userId },
    });
    if (!document || document.storagePath === 'pending') {
      throw new NotFoundException('CV file not found.');
    }
    if (document.format !== 'PDF' && document.format !== 'DOCX') {
      throw new BadRequestException('Upload a PDF or DOCX file.');
    }
    return {
      buffer: await readFile(this.absolutePath(document.storagePath)),
      format: document.format as 'PDF' | 'DOCX',
    };
  }

  async open(userId: string, id: string) {
    const document = await this.prisma.cvDocument.findFirst({
      where: { id, userId },
    });
    if (!document || document.storagePath === 'pending') {
      throw new NotFoundException('CV file not found.');
    }
    return {
      absolutePath: this.absolutePath(document.storagePath),
      mimeType: document.mimeType,
      downloadName: safeDownloadName(document.originalName),
    };
  }

  private absolutePath(relative: string) {
    const absolute = resolve(storageRoot, ...relative.split('/'));
    if (absolute !== storageRoot && !absolute.startsWith(`${storageRoot}${sep}`)) {
      throw new NotFoundException('CV file not found.');
    }
    return absolute;
  }

  private toView(document: {
    id: string;
    originalName: string;
    kind: CvKind;
    format: string;
    note: string;
    createdAt: Date;
  }) {
    return {
      id: document.id,
      name: document.originalName,
      kind: document.kind,
      format: document.format,
      updatedAt: document.createdAt.toISOString().slice(0, 10),
      note: document.note,
    };
  }
}

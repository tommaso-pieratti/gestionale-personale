
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import { memoryStorage } from 'multer';
import { Readable } from 'stream';

import type { Archiver } from 'archiver';

import { ArchivioAuthGuard } from './archivio-auth.guard';
import { ArchivioDocumentiService } from './archivio-documenti.service';

// ============================================================
// ARCHIVER - COMPATIBILITÀ COMMONJS
// ============================================================
// La libreria viene caricata con require.
// Il tipo Archiver serve a mantenere la tipizzazione
// senza utilizzare un export "default" inesistente.

const creaArchivio = require('archiver') as (
  formato: 'zip',
  opzioni: {
    zlib: {
      level: number;
    };
  },
) => Archiver;

@Controller('archivio-documenti')
export class ArchivioDocumentiController {
  constructor(
    private readonly service: ArchivioDocumentiService,
  ) {}

  // ============================================================
  // AUTENTICAZIONE
  // ============================================================

  // ============================================================
  // CARTELLE
  // ============================================================

  @Get('cartelle')
  @UseGuards(ArchivioAuthGuard)
  listCartelle() {
    return this.service.listCartelle();
  }

  @Post('cartelle')
  @UseGuards(ArchivioAuthGuard)
  createCartella(
    @Body()
    body: {
      nome?: string;
      categoria?: string;
    },
  ) {
    return this.service.createCartella(
      body?.nome,
      body?.categoria,
    );
  }

  @Patch('cartelle/:id')
  @UseGuards(ArchivioAuthGuard)
  renameCartella(
    @Param('id') id: string,
    @Body() body: { nome?: string },
  ) {
    return this.service.renameCartella(
      id,
      body?.nome,
    );
  }

  @Delete('cartelle/:id')
  @HttpCode(204)
  @UseGuards(ArchivioAuthGuard)
  async removeCartella(
    @Param('id') id: string,
  ) {
    await this.service.removeCartella(id);
  }

  // ============================================================
  // DOCUMENTI
  // ============================================================

  @Get()
  @UseGuards(ArchivioAuthGuard)
  list() {
    return this.service.list();
  }

  @Post('upload')
  @UseGuards(ArchivioAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 100 * 1024 * 1024,
        files: 1,
      },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('cartellaId') cartellaId?: string,
  ) {
    return this.service.upload(
      file,
      cartellaId,
    );
  }

  @Patch(':id/nome')
  @UseGuards(ArchivioAuthGuard)
  rinominaDocumento(@Param('id') id: string, @Body() body: { nome?: string }) {
    return this.service.rinominaDocumento(id, body?.nome);
  }

  @Patch(':id/cartella')
  @UseGuards(ArchivioAuthGuard)
  moveDocumento(
    @Param('id') id: string,
    @Body()
    body: {
      cartellaId?: string | null;
    },
  ) {
    if (
      !body ||
      !Object.prototype.hasOwnProperty.call(
        body,
        'cartellaId',
      )
    ) {
      throw new BadRequestException(
        'Specificare cartellaId, oppure null per rimuovere il documento dalla cartella',
      );
    }

    return this.service.moveDocumento(
      id,
      body.cartellaId,
    );
  }

  // ============================================================
  // DOWNLOAD DI PIÙ DOCUMENTI IN ZIP
  // ============================================================

  @Post('download-zip')
  @UseGuards(ArchivioAuthGuard)
  async downloadZip(
    @Body()
    body: {
      ids?: string[];
      categoria?: string;
      cartellaId?: string | null;
    },
    @Res() res: Response,
  ): Promise<void> {
    // Validazione di categoria, cartella e documenti.
    const esportazione =
      await this.service.preparaEsportazioneZip(
        body?.ids,
        body?.categoria,
        body?.cartellaId,
      );

    // Creazione dello ZIP.
    const archivio = creaArchivio('zip', {
      zlib: {
        level: 6,
      },
    });

    res.setHeader(
      'Content-Type',
      'application/zip',
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${esportazione.nomeFile}"`,
    );

    res.setHeader(
      'Cache-Control',
      'no-store',
    );

    res.setHeader(
      'X-Content-Type-Options',
      'nosniff',
    );

    const interrompi = (
      errore: Error,
    ): void => {
      archivio.abort();

      if (!res.destroyed) {
        res.destroy(errore);
      }
    };

    archivio.on('error', interrompi);

    res.on('close', () => {
      if (!res.writableEnded) {
        archivio.abort();
      }
    });

    // Trasmissione progressiva dello ZIP.
    archivio.pipe(res);

    // Ogni documento viene decifrato quando
    // il relativo stream viene letto.
    for (const entry of esportazione.entries) {
      const fileStream = Readable.from(
        this.contenutoDocumentoZip(entry.id),
      );

      fileStream.on('error', interrompi);

      archivio.append(fileStream, {
        name: entry.percorso,
      });
    }

    try {
      await archivio.finalize();
    } catch (error) {
      interrompi(
        error instanceof Error
          ? error
          : new Error(
              'Errore nella generazione ZIP',
            ),
      );
    }
  }

  private async *contenutoDocumentoZip(
    id: string,
  ): AsyncGenerator<Buffer> {
    const { content } =
      await this.service.getFile(id);

    yield content;
  }

  // ============================================================
  // MINIATURA FOTOGRAFIA
  // ============================================================

  @Get(':id/zip')
  @UseGuards(ArchivioAuthGuard)
  contenutoZip(@Param('id') id: string, @Query('page') page = '0') {
    if (typeof page !== 'string' || !/^[0-9]{1,6}$/.test(page)) {
      throw new BadRequestException('Pagina ZIP non valida.');
    }
    return this.service.contenutoZip(id, Number(page));
  }

  @Get(':id/miniatura')
  @UseGuards(ArchivioAuthGuard)
  async miniatura(
    @Param('id') id: string,
    @Query('intera') intera: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const miniatura =
      await this.service.getMiniatura(id, intera === '1');

    res.setHeader(
      'Content-Type',
      'image/jpeg',
    );

    res.setHeader(
      'Cache-Control',
      'private, no-store',
    );

    res.setHeader(
      'X-Content-Type-Options',
      'nosniff',
    );

    res.send(miniatura);
  }

  // ============================================================
  // DOWNLOAD SINGOLO DOCUMENTO
  // ============================================================

  @Get(':id/file')
  @UseGuards(ArchivioAuthGuard)
  async download(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { metadata, content } =
      await this.service.getFile(id);

    res.setHeader(
      'Content-Type',
      metadata.mimeType,
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="documento-${id}"`,
    );

    res.setHeader(
      'Cache-Control',
      'no-store',
    );

    res.setHeader(
      'X-Content-Type-Options',
      'nosniff',
    );

    res.send(content);
  }

  // ============================================================
  // ELIMINAZIONE DOCUMENTO
  // ============================================================

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(ArchivioAuthGuard)
  async remove(
    @Param('id') id: string,
  ) {
    await this.service.remove(id);
  }
}

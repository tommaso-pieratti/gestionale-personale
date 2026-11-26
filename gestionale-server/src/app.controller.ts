import { Body, Controller, Delete, Get, HttpCode, Post, Query, Req, Res, UnauthorizedException } from '@nestjs/common';
import { Request, Response } from 'express';
import { DataSource } from 'typeorm';
import { ArchivioDocumentiService } from './archivio-documenti/archivio-documenti.service';
import { WEB_SESSION, richiestaLocale, webSessionToken } from './identita';
import { writeAudit } from './audit.interceptor';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly archivio: ArchivioDocumentiService,
    private readonly database: DataSource,
  ) {}

  @Post('auth/login')
  @HttpCode(204)
  async login(
    @Body() body: { telegramId?: string; password?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const id = typeof body?.telegramId === 'string' && /^[1-9][0-9]{0,15}$/.test(body.telegramId)
      ? body.telegramId : null;
    const [user] = id ? await this.database.query(
      'SELECT id FROM utenti WHERE telegram_id = ? AND attivo = 1', [id],
    ) : [];
    try {
      const session = await this.archivio.login(body?.password ?? '', req.ip || 'unknown', user?.id ?? null);
      res.cookie(WEB_SESSION, session.token, {
        httpOnly: true, sameSite: 'strict', secure: req.secure,
        path: '/api', maxAge: session.expiresInSeconds * 1000,
      });
    } catch (error) {
      await writeAudit(this.database, 'Accesso gestionale negato', 'Credenziali rifiutate', user?.id ?? null);
      throw error;
    }
    await writeAudit(this.database, 'Accedi al gestionale', 'Sessione web avviata', user.id);
  }

  @Get('auth/sessione')
  @HttpCode(204)
  sessione() {
    if (!richiestaLocale()) throw new UnauthorizedException();
  }

  @Post('auth/logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = webSessionToken(req);
    if (!richiestaLocale() || !token) throw new UnauthorizedException();
    await this.archivio.logout(token);
    res.clearCookie(WEB_SESSION, { path: '/api', httpOnly: true, sameSite: 'strict', secure: req.secure });
  }


  @Get('profilo')
  getProfilo() {
    return this.appService.getProfilo();
  }

  @Get('log')
  getLog(@Query('prima') prima?: string) {
    return this.appService.getLog(prima);
  }

  @Get('log/utente')
  getUtenteLog() {
    return this.appService.getUtenteLog();
  }

  @Delete('log')
  eliminaLog() {
    return this.appService.eliminaLog();
  }

  @Post('log/eventi')
  @HttpCode(204)
  async registraEvento(@Body() body: unknown, @Req() request: Request) {
    await this.appService.registraEvento(body, request.get('X-TimmiaBot-Telegram-Id'));
  }

  @Post('log/eventi-locali')
  @HttpCode(204)
  async registraEventoLocale(@Body() body: unknown) {
    await this.appService.registraEventoLocale(body);
  }

  @Get('status')
  getStatus() {
    return this.appService.getStatus();
  }
}
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, timingSafeEqual } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { DataSource } from 'typeorm';
import { watchAudit } from './audit.interceptor';

const identita = new AsyncLocalStorage<{ utenteId: number | null; telegram: boolean; locale: boolean }>();

export function proprietarioLog(): number | null {
  return identita.getStore()?.utenteId ?? null;
}

export function utenteCorrente(): number {
  const corrente = identita.getStore();
  if (corrente?.utenteId == null) {
    throw new UnauthorizedException('Utente non identificato');
  }
  return corrente.utenteId;
}

export function richiestaTelegram(): boolean {
  return identita.getStore()?.telegram === true;
}

export function richiestaLocale(): boolean {
  return identita.getStore()?.locale === true;
}

function chiaveValida(presentata: string): boolean {
  const chiave = process.env.TIMMIABOT_ARCHIVE_KEY;
  if (!chiave) return false;
  const attesa = Buffer.from(chiave);
  const ricevuta = Buffer.from(presentata);
  return attesa.length === ricevuta.length && timingSafeEqual(attesa, ricevuta);
}

export const WEB_SESSION = 'gestionale_sessione';

export function webSessionToken(request: Request): string | undefined {
  const cookie = request.headers.cookie?.match(/(?:^|;\s*)gestionale_sessione=([A-Za-z0-9_-]{43})(?:;|$)/);
  return cookie?.[1];
}

export function webSessionHash(token: string): Buffer {
  return createHash('sha256').update('gestionale-web:').update(token).digest();
}

export function installaIdentita(app: INestApplication): void {
  const database = app.get(DataSource);
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    const path = req.path.toLowerCase().replace(/\/+$/, '');
    if (!path.startsWith('/api/') || path === '/api/status' || req.method === 'OPTIONS') {
      next();
      return;
    }
    const telegramId = req.get('X-TimmiaBot-Telegram-Id');
    const chiave = req.get('X-TimmiaBot-Archive-Key');
    const internal = path === '/api/log/eventi' && req.method === 'POST';
    const eventoLocale = path === '/api/log/eventi-locali' && req.method === 'POST';
    const telegram = telegramId !== undefined || chiave !== undefined;
    if ((telegram || internal) && (
      req.socket.remoteAddress !== '127.0.0.1' ||
      !telegramId || !/^[1-9][0-9]{0,15}$/.test(telegramId) ||
      !chiave || !chiaveValida(chiave)
    )) {
      watchAudit(database, req, res, null);
      res.status(401).json({ message: 'Identità Telegram non valida' });
      return;
    }

    const login = path === '/api/auth/login' && req.method === 'POST';
    if (!telegram && !['GET', 'HEAD'].includes(req.method) && req.get('X-Gestionale-Web') !== '1') {
      res.status(403).json({ message: 'Richiesta non consentita' });
      return;
    }

    try {
      const token = webSessionToken(req);
      const utenti: { id: number }[] = telegram
        ? await database.query('SELECT id FROM utenti WHERE telegram_id = ? AND attivo = 1', [telegramId])
        : token && !login
          ? await database.query(
              'SELECT u.id FROM archivio_sessioni s JOIN utenti u ON u.id = s.utente_id ' +
              'WHERE s.token_hash = ? AND s.scade_il > CURRENT_TIMESTAMP(6) AND u.attivo = 1',
              [webSessionHash(token)],
            )
          : [];
      const owner = utenti.length === 1 ? utenti[0].id : null;
      const locale = !telegram && owner !== null;
      if (!internal && !login && (!eventoLocale || !locale)) watchAudit(database, req, res, owner, telegramId);
      if (!internal && !login && owner === null) {
        res.status(401).json({ message: 'Accedi al gestionale' });
        return;
      }
      identita.run({ utenteId: owner, telegram, locale }, next);
    } catch (errore) {
      next(errore);
    }
  });
}

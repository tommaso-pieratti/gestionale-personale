import { writeAudit } from './audit.interceptor';
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { proprietarioLog, richiestaLocale, richiestaTelegram, utenteCorrente } from './identita';

@Injectable()
export class AppService {
  constructor(private readonly database: DataSource) {}

  async getProfilo() {
    if (!richiestaTelegram() && !richiestaLocale()) {
      throw new UnauthorizedException('Apri App dalla chat di TimmiaBot.');
    }

    const [profilo] = await this.database.query(
      'SELECT nome, cognome, email, CAST(telegram_id AS CHAR) AS telegramId, telegram_username AS username FROM utenti WHERE id = ? AND attivo = 1',
      [utenteCorrente()],
    );
    if (!profilo) {
      throw new UnauthorizedException('Profilo non disponibile.');
    }
    return profilo;
  }

  async registraEvento(body: unknown, telegramId?: string) {
    if (!richiestaTelegram() || !telegramId) throw new UnauthorizedException();
    const event = body as { action?: unknown; description?: unknown } | null;
    if (typeof event?.action !== 'string' || !event.action || event.action.length > 100 ||
        typeof event.description !== 'string' || !event.description || event.description.length > 1000) {
      throw new BadRequestException('Evento non valido.');
    }
    await writeAudit(this.database, event.action, event.description, proprietarioLog(), telegramId);
  }

  async registraEventoLocale(body: unknown) {
    if (!richiestaLocale()) throw new UnauthorizedException();
    const event = body as { pagina?: unknown } | null;
    if (typeof event?.pagina !== 'string' || !/^\/(?:[a-z0-9-]+\/?){0,8}$/.test(event.pagina) ||
        event.pagina.length > 160) {
      throw new BadRequestException('Pagina non valida.');
    }
    await writeAudit(this.database, 'Apri pagina gestionale', event.pagina, utenteCorrente());
  }

  async getUtenteLog() {
    const { nome, cognome, telegramId, username } = await this.getProfilo();
    const [{ total }] = await this.database.query(
      'SELECT COUNT(*) AS total FROM `LOG` WHERE utente_id = ?', [utenteCorrente()],
    );
    return { nome, cognome, telegramId, username, total: Number(total) };
  }

  async eliminaLog() {
    if (!richiestaTelegram() && !richiestaLocale()) throw new UnauthorizedException('Apri App dalla chat di TimmiaBot.');
    const result = await this.database.query('DELETE FROM `LOG` WHERE utente_id = ?', [utenteCorrente()]);
    return { eliminati: result.affectedRows };
  }

  async getLog(prima?: string) {
    if (!richiestaTelegram() && !richiestaLocale()) {
      throw new UnauthorizedException('Apri App dalla chat di TimmiaBot.');
    }
    if (prima !== undefined && (typeof prima !== 'string' || !/^[1-9][0-9]{0,19}$/.test(prima))) {
      throw new BadRequestException('Riferimento log non valido.');
    }
    const rows = await this.database.query(
      `SELECT CAST(\`ID\` AS CHAR) AS id, DATE_FORMAT(\`TIME\`, '%Y-%m-%dT%H:%i:%sZ') AS time,
              \`ACTION\` AS action, \`FROM\` AS source, \`WHO\` AS who, \`DESCRIPTION\` AS description
       FROM \`LOG\` WHERE utente_id = ? ${prima ? 'AND \`ID\` < ?' : ''}
       ORDER BY \`ID\` DESC LIMIT 31`,
      prima ? [utenteCorrente(), prima] : [utenteCorrente()],
    );
    const entries = rows.slice(0, 30);
    return { entries, next: rows.length > 30 ? entries[29].id : null };
  }

  getStatus() {
    return {
      application: 'Gestionale Personale',
      status: 'online',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }
}
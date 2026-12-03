import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { DataSource } from 'typeorm';


const actions: [RegExp, string][] = [
  [/^GET \/api\/profilo$/, 'Visualizza profilo'],
  [/^GET \/api\/log\/utente$/, 'Consulta riepilogo log'],
  [/^DELETE \/api\/log$/, 'Svuota storico log'],
  [/^GET \/api\/log$/, 'Consulta log'],
  [/^GET \/api\/finanze\/(?:conto|riepilogo)$/, 'Consulta saldo e finanze'],
  [/^GET \/api\/finanze\/movimenti$/, 'Consulta movimenti'],
  [/^GET \/api\/finanze\/salvadanai$/, 'Consulta salvadanai'],
  [/^GET \/api\/finanze\/salvadanai\/(\d+)$/, 'Visualizza salvadanaio'],
  [/^PATCH \/api\/finanze\/salvadanai\/\d+\/operazioni\/(\d+)$/, 'Modifica movimento salvadanaio'],
  [/^DELETE \/api\/finanze\/salvadanai\/\d+\/operazioni\/(\d+)$/, 'Elimina movimento salvadanaio'],
  [/^GET \/api\/finanze\/salvadanai\/(\d+)\/operazioni$/, 'Consulta storico salvadanaio'],
  [/^GET \/api\/carburante\/benzinai$/, 'Consulta benzinai'],
  [/^GET \/api\/carburante\/benzinai\/(\d+)$/, 'Visualizza benzinaio'],
  [/^POST \/api\/carburante\/benzinai$/, 'Aggiungi benzinaio'],
  [/^PUT \/api\/carburante\/benzinai\/(\d+)$/, 'Modifica benzinaio'],
  [/^DELETE \/api\/carburante\/benzinai\/(\d+)$/, 'Elimina benzinaio'],
  [/^GET \/api\/carburante\/riepilogo$/, 'Consulta riepilogo carburante'],
  [/^GET \/api\/carburante\/auto$/, 'Consulta auto'],
  [/^GET \/api\/carburante\/auto\/(\d+)$/, 'Visualizza auto'],
  [/^GET \/api\/carburante\/rifornimenti$/, 'Consulta rifornimenti'],
  [/^GET \/api\/carburante\/rifornimenti\/(\d+)$/, 'Visualizza rifornimento'],
  [/^GET \/api\/archivio-documenti$/, 'Consulta documenti'],
  [/^GET \/api\/archivio-documenti\/cartelle$/, 'Consulta cartelle'],
  [/^GET \/api\/archivio-documenti\/(\d+)\/miniatura$/, 'Visualizza anteprima'],
  [/^GET \/api\/archivio-documenti\/(\d+)\/zip$/, 'Consulta contenuto ZIP'],
  [/^GET \/api\/archivio-documenti\/(\d+)\/file$/, 'Accedi al file'],
  [/^POST \/api\/archivio-documenti\/download-zip$/, 'Esporta documenti in ZIP'],
  [/^POST \/api\/archivio-documenti\/login$/, 'Accedi all’archivio'],
  [/^POST \/api\/archivio-documenti\/logout$/, 'Esci dall’archivio'],
  [/^POST \/api\/finanze\/conto\/saldo-iniziale$/, 'Imposta saldo iniziale'],
  [/^POST \/api\/finanze\/movimenti$/, 'Crea movimento'],
  [/^PATCH \/api\/finanze\/movimenti\/(\d+)$/, 'Modifica movimento'],
  [/^DELETE \/api\/finanze\/movimenti\/(\d+)$/, 'Annulla movimento'],
  [/^POST \/api\/finanze\/salvadanai$/, 'Crea salvadanaio'],
  [/^PATCH \/api\/finanze\/salvadanai\/(\d+)$/, 'Modifica salvadanaio'],
  [/^POST \/api\/finanze\/salvadanai\/(\d+)\/accantona$/, 'Accantona nel salvadanaio'],
  [/^POST \/api\/finanze\/salvadanai\/(\d+)\/preleva$/, 'Preleva dal salvadanaio'],
  [/^POST \/api\/carburante\/auto$/, 'Aggiungi auto'],
  [/^PUT \/api\/carburante\/auto\/(\d+)$/, 'Modifica auto'],
  [/^DELETE \/api\/carburante\/auto\/(\d+)$/, 'Elimina auto'],
  [/^POST \/api\/carburante\/rifornimenti$/, 'Aggiungi rifornimento'],
  [/^PUT \/api\/carburante\/rifornimenti\/(\d+)$/, 'Modifica rifornimento'],
  [/^DELETE \/api\/carburante\/rifornimenti\/(\d+)$/, 'Elimina rifornimento'],
  [/^POST \/api\/archivio-documenti\/cartelle$/, 'Crea cartella'],
  [/^PATCH \/api\/archivio-documenti\/cartelle\/(\d+)$/, 'Rinomina cartella'],
  [/^DELETE \/api\/archivio-documenti\/cartelle\/(\d+)$/, 'Elimina cartella'],
  [/^POST \/api\/archivio-documenti\/upload$/, 'Carica documento'],
  [/^PATCH \/api\/archivio-documenti\/(\d+)\/nome$/, 'Rinomina documento'],
  [/^PATCH \/api\/archivio-documenti\/(\d+)\/cartella$/, 'Sposta documento'],
  [/^DELETE \/api\/archivio-documenti\/(\d+)$/, 'Elimina documento'],
];

const fields: [string, string][] = [
  ['eliminati', 'Log eliminati'], ['nome', 'Nome'], ['nomeOriginale', 'File'], ['descrizione', 'Descrizione'],
  ['categoria', 'Categoria'], ['tipo', 'Tipo'], ['importo', 'Importo'],
  ['saldoIniziale', 'Saldo iniziale'], ['obiettivo', 'Obiettivo'],
  ['dataMovimento', 'Data movimento'], ['dataObiettivo', 'Data obiettivo'],
  ['targa', 'Targa'], ['autoId', 'Auto'], ['benzinaioId', 'Benzinaio'], ['dataRifornimento', 'Data rifornimento'],
  ['litri', 'Litri'], ['prezzoAlLitro', 'Prezzo al litro'], ['tipoRifornimento', 'Carburante'],
  ['kmAttuali', 'Chilometraggio'], ['distributore', 'Distributore'], ['cartellaId', 'Cartella'],
];

const logger = new Logger('Audit');
const detailKey = 'auditDetail';

export async function writeAudit(
  database: DataSource, action: string, description: string,
  owner: number | null, telegramId?: string,
): Promise<void> {
  await database.query(
      'INSERT INTO `LOG` (`TIME`,`ACTION`,`FROM`,`WHO`,`DESCRIPTION`,utente_id) VALUES (UTC_TIMESTAMP(6),?,?,?,?,?)',
      [action, telegramId ? 'telegram' : 'localhost', telegramId ?? null, description.slice(0, 1000), owner],
  );
}

function describeRoute(request: Request) {
  const route = `${request.method} ${request.path.toLowerCase().replace(/\/+$/, '')}`;
  for (const [pattern, action] of actions) {
    const match = pattern.exec(route);
    if (match) return { action, pathId: match[1], route };
  }
  return { action: 'Richiesta gestionale', pathId: undefined, route };
}

export function watchAudit(
  database: DataSource, request: Request, response: Response,
  owner: number | null, telegramId?: string,
): void {
  const { action, pathId, route } = describeRoute(request);
  const record = (outcome: string) => {
    const detail = response.locals[detailKey] || (pathId ? `Riferimento #${pathId}` : '');
    const safeRoute = route.replace(/[^a-z0-9 /_-]/gi, '_').slice(0, 160);
    void writeAudit(database, action, [outcome, safeRoute, detail].filter(Boolean).join(' · '), owner, telegramId)
      .catch(() => logger.error(`Impossibile registrare l’azione: ${action}`));
  };
  response.once('finish', () => record(`HTTP ${response.statusCode}`));
  response.once('close', () => {
    if (!response.writableFinished) record('Connessione interrotta');
  });
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    if (['GET', 'HEAD'].includes(request.method)) return next.handle();
    const { action, pathId } = describeRoute(request);
    return next.handle().pipe(tap(result => {
      const record = result?.operazione ?? result;
      const data = { ...request.body, ...record };
      const parts: string[] = [];
      const id = pathId ?? record?.id ?? record?.contoId;
      if (id != null) parts.push(`Riferimento #${id}`);
      for (const [key, label] of fields) {
        const value = data[key];
        if ((typeof value === 'string' && value.trim()) || typeof value === 'number') {
          parts.push(`${label}: ${String(value).replace(/[\r\n\t]+/g, ' ').slice(0, 160)}`);
        }
      }
      if (Array.isArray(data.ids)) parts.push(`File richiesti: ${data.ids.length}`);
      if (action === 'Sposta documento' && data.cartellaId == null) parts.push('Destinazione: fuori dalle cartelle');
      http.getResponse<Response>().locals[detailKey] = parts.join(' · ');
    }));
  }
}

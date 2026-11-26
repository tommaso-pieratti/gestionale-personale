import { CanActivate, Injectable, UnauthorizedException } from '@nestjs/common';
import { richiestaLocale, richiestaTelegram } from '../identita';

@Injectable()
export class ArchivioAuthGuard implements CanActivate {
  canActivate(): boolean {
    if (richiestaTelegram() || richiestaLocale()) return true;
    throw new UnauthorizedException('Accesso richiesto');
  }
}

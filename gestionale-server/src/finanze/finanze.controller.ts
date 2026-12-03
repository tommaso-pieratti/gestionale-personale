
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { FinanzeService } from './finanze.service';

import { ImpostaSaldoInizialeDto } from './dto/imposta-saldo-iniziale.dto';
import { CreaMovimentoDto } from './dto/crea-movimento.dto';
import { ModificaMovimentoDto } from './dto/modifica-movimento.dto';
import { CreaSalvadanaioDto } from './dto/crea-salvadanaio.dto';
import { ModificaOperazioneSalvadanaioDto, OperazioneSalvadanaioDto } from './dto/operazione-salvadanaio.dto';

@Controller('finanze')
export class FinanzeController {
  constructor(
    private readonly finanzeService: FinanzeService,
  ) {}

  // =====================================================
  // CONTO
  // =====================================================

  @Get('conto')
  getConto() {
    return this.finanzeService.getConto();
  }

  @Post('conto/saldo-iniziale')
  impostaSaldoIniziale(
    @Body() dto: ImpostaSaldoInizialeDto,
  ) {
    return this.finanzeService.impostaSaldoIniziale(
      dto,
    );
  }

  @Get('riepilogo')
  getRiepilogo() {
    return this.finanzeService.getRiepilogo();
  }

  // =====================================================
  // MOVIMENTI
  // =====================================================

  @Get('movimenti')
  getMovimenti(@Query('salvadanai') salvadanai?: string) {
    return this.finanzeService.getMovimenti(salvadanai === '1');
  }

  @Post('movimenti')
  creaMovimento(
    @Body() dto: CreaMovimentoDto,
  ) {
    return this.finanzeService.creaMovimento(dto);
  }

  @Patch('movimenti/:id')
  modificaMovimento(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ModificaMovimentoDto,
  ) {
    return this.finanzeService.modificaMovimento(
      id,
      dto,
    );
  }

  @Delete('movimenti/:id')
  annullaMovimento(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.finanzeService.annullaMovimento(
      id,
    );
  }

  // =====================================================
  // SALVADANAI
  // =====================================================

  @Get('salvadanai')
  getSalvadanai() {
    return this.finanzeService.getSalvadanai();
  }

  @Get('salvadanai/:id')
  getSalvadanaio(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.finanzeService.getSalvadanaio(
      id,
    );
  }

  @Post('salvadanai')
  creaSalvadanaio(
    @Body() dto: CreaSalvadanaioDto,
  ) {
    return this.finanzeService.creaSalvadanaio(
      dto,
    );
  }

  @Patch('salvadanai/:id')
  modificaSalvadanaio(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreaSalvadanaioDto,
  ) {
    return this.finanzeService.modificaSalvadanaio(id, dto);
  }

  @Post('salvadanai/:id/accantona')
  accantona(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OperazioneSalvadanaioDto,
  ) {
    return this.finanzeService.accantona(
      id,
      dto,
    );
  }

  @Post('salvadanai/:id/preleva')
  preleva(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OperazioneSalvadanaioDto,
  ) {
    return this.finanzeService.preleva(
      id,
      dto,
    );
  }

  @Patch('salvadanai/:id/operazioni/:operazioneId')
  modificaOperazione(
    @Param('id', ParseIntPipe) id: number,
    @Param('operazioneId', ParseIntPipe) operazioneId: number,
    @Body() dto: ModificaOperazioneSalvadanaioDto,
  ) {
    return this.finanzeService.aggiornaOperazione(id, operazioneId, dto);
  }

  @Delete('salvadanai/:id/operazioni/:operazioneId')
  eliminaOperazione(
    @Param('id', ParseIntPipe) id: number,
    @Param('operazioneId', ParseIntPipe) operazioneId: number,
  ) {
    return this.finanzeService.aggiornaOperazione(id, operazioneId);
  }

  @Get('salvadanai/:id/operazioni')
  getOperazioni(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.finanzeService.getOperazioni(
      id,
    );
  }
}

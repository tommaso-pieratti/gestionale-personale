
import {
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { TipoOperazioneSalvadanaio } from '../entities/operazione-salvadanaio.entity';

export class OperazioneSalvadanaioDto {
  @IsString()
  @Matches(/^\d{1,13}(\.\d{1,2})?$/, {
    message: 'Importo non valido',
  })
  importo: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  nota?: string;
}

export class ModificaOperazioneSalvadanaioDto extends OperazioneSalvadanaioDto {
  @IsOptional()
  @IsEnum(TipoOperazioneSalvadanaio)
  tipo?: TipoOperazioneSalvadanaio;
}

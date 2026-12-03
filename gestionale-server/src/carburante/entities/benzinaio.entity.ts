import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const CARBURANTI = ['benzina', 'diesel', 'gpl', 'metano', 'adblue'] as const;

@Entity('carburante_benzinai')
export class Benzinaio {
  @PrimaryGeneratedColumn({ type: 'int', unsigned: true })
  id: number;

  @Column({ name: 'utente_id', type: 'int', unsigned: true })
  utenteId: number;

  @Column({ length: 100 })
  marca: string;

  @Column({ length: 150 })
  nome: string;

  @Column({ length: 255 })
  indirizzo: string;

  @Column({ length: 150 })
  luogo: string;

  @Column({ length: 150 })
  citta: string;

  @Column({ type: 'simple-json' })
  prezzi: Partial<Record<typeof CARBURANTI[number], string>>;

  @Column({ name: 'prezzi_aggiornati_il', type: 'simple-json', nullable: true })
  prezziAggiornatiIl: Partial<Record<typeof CARBURANTI[number], string>> | null;
}

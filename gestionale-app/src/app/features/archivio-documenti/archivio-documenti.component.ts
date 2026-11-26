import { ActivatedRoute, Router } from '@angular/router';

import {
  Component,
  OnDestroy,
  OnInit,
  AfterViewInit,
  ElementRef,
  QueryList,
  ViewChildren,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { firstValueFrom, Subscription } from 'rxjs';

import {
  ArchivioApiService,
  ArchivioDocumento,
  ArchivioCartella,
  CategoriaArchivio,
} from './services/archivio-api.service';

interface CartellaLocale {
  id: string;
  nome: string;
  categoria: CategoriaArchivio;
  creataIl?: string;
}

interface OrganizzazioneLocale {
  cartelle: CartellaLocale[];
  assegnazioni: Record<string, string>;
}

@Component({
  selector: 'app-archivio-documenti',
  templateUrl: './archivio-documenti.component.html',
  styleUrls: ['./archivio-documenti.component.scss'],
})
export class ArchivioDocumentiComponent
  implements OnInit, AfterViewInit, OnDestroy
{
  @ViewChildren('miniaturaElemento')
  private miniatureElementi!: QueryList<ElementRef<HTMLElement>>;

  miniatureUrl: Record<string, string> = {};
  downloadZipInCorso = false;
  private osservatoreMiniature: IntersectionObserver | null = null;
  private miniatureChanges: Subscription | null = null;
  private miniatureRichieste = new Set<string>();
  private miniatureCoda: string[] = [];
  private miniatureAttive = 0;
  private readonly massimoMiniatureParallele = 3;
  private generazioneMiniature = 0;
  private miniatureSubscriptions = new Set<Subscription>();

  documenti: ArchivioDocumento[] = [];
  cartelle: ArchivioCartella[] = [];

  occupato = false;
  caricamento = false;

  errore = '';
  messaggio = '';

  categoria: CategoriaArchivio = 'pdf';
  categoriaTelegramAperta = false;
  documentoInModifica: string | null = null;
  nuovoNomeDocumento = '';
  nuovaCartellaDocumento = '';
  anteprimaZip: { files: string[]; total: number; hasNext: boolean } | null =
    null;
  paginaZip = 0;
  private documentoZip: ArchivioDocumento | null = null;
  private richiestaAnteprima?: Subscription;
  cartellaApertaId: string | null = null;

  ricerca = '';
  trascinamentoAttivo = false;

  nomeNuovaCartella = '';

  cartellaInModificaId: string | null = null;
  nomeCartellaInModifica = '';

  mostraSelezioneCartella = false;
  fileDaCaricare: File[] = [];
  private readonly ordineNomi = new Intl.Collator('it', {
    numeric: true,
    sensitivity: 'base',
  });
  cartellaDestinazioneId = '';

  anteprimaUrl: SafeResourceUrl | null = null;
  anteprimaNome = '';
  anteprimaTipo = '';

  private objectUrl: string | null = null;

  private readonly storageKey = 'gestionale_archivio_organizzazione_v1';

  private readonly migrazioneKey = 'gestionale_archivio_migrazione_db_v1';

  private aggiornamentoInCorso = false;
  private routeChanges?: Subscription;
  private distrutto = false;

  constructor(
    public readonly api: ArchivioApiService,
    private readonly sanitizer: DomSanitizer,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.routeChanges = this.route.paramMap.subscribe((params) => {
      const categoria = params.get('categoria');
      const valida =
        categoria === 'foto' || categoria === 'pdf' || categoria === 'zip';
      const nuovaCategoria = valida ? categoria : 'pdf';
      const cartella = valida ? params.get('cartellaId') : null;

      this.categoriaTelegramAperta = valida;
      if (
        this.categoria === nuovaCategoria &&
        this.cartellaApertaId === cartella
      )
        return;
      this.liberaMiniature();
      this.chiudiAnteprima();
      this.annullaCaricamento();
      this.annullaModificaCartella();
      this.documentoInModifica = null;
      this.ricerca = '';
      this.errore = '';
      this.messaggio = '';
      this.categoria = nuovaCategoria;
      this.cartellaApertaId = cartella;
    });
    void this.aggiorna();
  }

  ngAfterViewInit(): void {
    if (typeof IntersectionObserver !== 'undefined') {
      this.osservatoreMiniature = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const id = (entry.target as HTMLElement).dataset['miniaturaId'];
            if (id) this.accodaMiniatura(id);
            this.osservatoreMiniature?.unobserve(entry.target);
          }
        },
        { rootMargin: '180px 0px', threshold: 0.01 },
      );
    }

    this.miniatureChanges = this.miniatureElementi.changes.subscribe(() =>
      this.osservaMiniature(),
    );
    this.osservaMiniature();
  }

  private osservaMiniature(): void {
    if (this.distrutto) return;
    this.osservatoreMiniature?.disconnect();
    if (!this.miniatureElementi) return;
    for (const elemento of this.miniatureElementi.toArray()) {
      const id = elemento.nativeElement.dataset['miniaturaId'];
      if (!id || this.miniatureUrl[id] || this.miniatureRichieste.has(id))
        continue;
      if (this.osservatoreMiniature) {
        this.osservatoreMiniature.observe(elemento.nativeElement);
      } else {
        this.accodaMiniatura(id);
      }
    }
  }

  private accodaMiniatura(id: string): void {
    if (
      this.distrutto ||
      this.miniatureUrl[id] ||
      this.miniatureRichieste.has(id)
    )
      return;
    this.miniatureRichieste.add(id);
    this.miniatureCoda.push(id);
    this.avviaMiniature();
  }

  private avviaMiniature(): void {
    while (
      this.miniatureAttive < this.massimoMiniatureParallele &&
      this.miniatureCoda.length &&
      !this.distrutto
    ) {
      const id = this.miniatureCoda.shift()!;
      const generazione = this.generazioneMiniature;
      this.miniatureAttive++;
      const subscription = this.api.miniatura(id, this.categoria).subscribe({
        next: (blob) => {
          if (generazione !== this.generazioneMiniature) return;
          this.miniatureUrl = {
            ...this.miniatureUrl,
            [id]: URL.createObjectURL(blob),
          };
        },
        error: () => {
          // Mantiene l'icona per le immagini non supportate.
          termina();
        },
        complete: () => termina(),
      });
      const termina = () => {
        this.miniatureSubscriptions.delete(subscription);
        if (generazione !== this.generazioneMiniature) return;
        this.miniatureAttive--;
        this.avviaMiniature();
      };
      this.miniatureSubscriptions.add(subscription);
    }
  }

  private liberaMiniature(): void {
    this.generazioneMiniature++;
    this.osservatoreMiniature?.disconnect();
    for (const subscription of this.miniatureSubscriptions)
      subscription.unsubscribe();
    this.miniatureSubscriptions.clear();
    for (const url of Object.values(this.miniatureUrl))
      URL.revokeObjectURL(url);
    this.miniatureUrl = {};
    this.miniatureRichieste.clear();
    this.miniatureCoda = [];
    this.miniatureAttive = 0;
  }

  ngOnDestroy(): void {
    this.distrutto = true;

    this.chiudiAnteprima();
    this.routeChanges?.unsubscribe();
    this.miniatureChanges?.unsubscribe();
    this.liberaMiniature();
    this.osservatoreMiniature?.disconnect();
  }

  get titoloCategoria(): string {
    switch (this.categoria) {
      case 'pdf':
        return 'I tuoi PDF';
      case 'foto':
        return 'Le tue foto';
      case 'zip':
        return 'I tuoi ZIP';
    }
  }

  get descrizioneCategoria(): string {
    switch (this.categoria) {
      case 'pdf':
        return 'Organizza i tuoi documenti PDF in cartelle.';
      case 'foto':
        return 'Conserva e organizza le tue fotografie.';
      case 'zip':
        return 'Conserva i tuoi archivi ZIP in cartelle.';
    }
  }

  get cartelleCategoria(): ArchivioCartella[] {
    return this.cartelle
      .filter((cartella) => cartella.categoria === this.categoria)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  }

  get cartellaAperta(): ArchivioCartella | undefined {
    return this.cartelle.find(
      (cartella) => cartella.id === this.cartellaApertaId,
    );
  }

  get documentiCategoria(): ArchivioDocumento[] {
    return this.documenti.filter(
      (doc) => this.categoriaDocumento(doc) === this.categoria,
    );
  }

  get documentiVisibili(): ArchivioDocumento[] {
    const testo = this.ricerca.trim().toLowerCase();

    return this.documentiCategoria
      .filter((doc) => {
        const cartellaId = doc.cartellaId || null;

        const posizioneCorretta =
          this.cartellaApertaId === null
            ? cartellaId === null
            : cartellaId === this.cartellaApertaId;

        const nomeCorretto =
          !testo || doc.nomeOriginale.toLowerCase().includes(testo);

        return posizioneCorretta && nomeCorretto;
      })
      .sort((a, b) =>
        this.categoria === 'pdf'
          ? this.ordineNomi.compare(a.nomeOriginale, b.nomeOriginale)
          : b.creatoIl.localeCompare(a.creatoIl) ||
            this.ordineNomi.compare(b.id, a.id),
      );
  }

  get totalePdf(): number {
    return this.documenti.filter((doc) => doc.mimeType === 'application/pdf')
      .length;
  }

  get totaleFoto(): number {
    return this.documenti.filter((doc) => doc.mimeType.startsWith('image/'))
      .length;
  }

  get totaleZip(): number {
    return this.documenti.filter(
      (doc) => this.categoriaDocumento(doc) === 'zip',
    ).length;
  }

  private categoriaDocumento(doc: ArchivioDocumento): CategoriaArchivio {
    if (doc.mimeType === 'application/pdf') {
      return 'pdf';
    }

    if (doc.mimeType.startsWith('image/')) {
      return 'foto';
    }

    return 'zip';
  }

  private erroreApi(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      if (this.api.sessioneTelegram) {
        this.errore = 'Sessione scaduta. Riapri App dalla chat di TimmiaBot.';
        return;
      }
      this.errore = 'Sessione scaduta o accesso non autorizzato.';
      return;
    }

    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;

      if (typeof message === 'string') {
        this.errore = message;
        return;
      }

      if (Array.isArray(message)) {
        this.errore = message.join(', ');
        return;
      }

      if (error.status === 413) {
        this.errore = 'Il file supera il limite consentito.';
        return;
      }
    }

    this.errore = 'Operazione non riuscita.';
  }

  async aggiorna(): Promise<void> {
    if (this.aggiornamentoInCorso) {
      return;
    }

    this.aggiornamentoInCorso = true;
    this.caricamento = true;
    this.errore = '';

    try {
      let [documenti, cartelle] = await Promise.all([
        firstValueFrom(this.api.elenco()),
        firstValueFrom(this.api.elencoCartelle()),
      ]);

      if (this.distrutto) {
        return;
      }

      const migrato = await this.migraOrganizzazioneLocale(documenti, cartelle);

      if (migrato) {
        [documenti, cartelle] = await Promise.all([
          firstValueFrom(this.api.elenco()),
          firstValueFrom(this.api.elencoCartelle()),
        ]);
      }

      if (this.distrutto) {
        return;
      }

      this.documenti = documenti;
      this.cartelle = cartelle;

      if (
        this.cartellaApertaId &&
        !this.cartelle.some(
          (cartella) =>
            cartella.id === this.cartellaApertaId &&
            cartella.categoria === this.categoria,
        )
      ) {
        this.cartellaApertaId = null;
        if (this.api.sessioneTelegram) {
          void this.router.navigate(['/archivio-documenti', this.categoria], {
            replaceUrl: true,
          });
        }
      }
    } catch (error) {
      this.erroreApi(error);
    } finally {
      this.caricamento = false;
      this.aggiornamentoInCorso = false;
    }
  }

  // ==========================================================
  // MIGRAZIONE DAL LOCALSTORAGE A MARIADB
  // ==========================================================

  private leggiOrganizzazioneLocale(): OrganizzazioneLocale | null {
    try {
      const salvato = localStorage.getItem(this.storageKey);

      if (!salvato) {
        return null;
      }

      const dati = JSON.parse(salvato);

      if (
        !dati ||
        !Array.isArray(dati.cartelle) ||
        !dati.assegnazioni ||
        typeof dati.assegnazioni !== 'object' ||
        Array.isArray(dati.assegnazioni)
      ) {
        throw new Error('Organizzazione locale non valida');
      }

      const cartelle: CartellaLocale[] = [];

      for (const elemento of dati.cartelle) {
        if (
          !elemento ||
          typeof elemento.id !== 'string' ||
          typeof elemento.nome !== 'string' ||
          !['pdf', 'foto', 'zip'].includes(elemento.categoria)
        ) {
          throw new Error('Cartella locale non valida');
        }

        cartelle.push({
          id: elemento.id,
          nome: elemento.nome,
          categoria: elemento.categoria,
        });
      }

      const assegnazioni: Record<string, string> = {};

      for (const [id, cartellaId] of Object.entries(dati.assegnazioni)) {
        if (typeof cartellaId !== 'string') {
          throw new Error('Assegnazione locale non valida');
        }

        assegnazioni[id] = cartellaId;
      }

      return { cartelle, assegnazioni };
    } catch {
      throw new Error(
        'I dati delle vecchie cartelle nel browser non sono leggibili. ' +
          'Non sono stati cancellati: verifica il localStorage.',
      );
    }
  }

  private async migraOrganizzazioneLocale(
    documenti: ArchivioDocumento[],
    cartelleServer: ArchivioCartella[],
  ): Promise<boolean> {
    if (localStorage.getItem(this.migrazioneKey) === 'completata') {
      return false;
    }

    const dati = this.leggiOrganizzazioneLocale();

    if (!dati) {
      return false;
    }

    if (
      dati.cartelle.length === 0 &&
      Object.keys(dati.assegnazioni).length === 0
    ) {
      localStorage.setItem(this.migrazioneKey, 'completata');
      return false;
    }

    const corrispondenze = new Map<string, string>();
    const cartelleDisponibili = [...cartelleServer];

    // Crea le cartelle mancanti. Le cartelle già migrate
    // vengono riconosciute dal nome e dalla categoria.
    for (const locale of dati.cartelle) {
      if (!locale.nome.trim()) {
        throw new Error('Una vecchia cartella non ha un nome valido.');
      }

      let remota = cartelleDisponibili.find(
        (cartella) =>
          cartella.categoria === locale.categoria &&
          cartella.nome.trim().toLowerCase() ===
            locale.nome.trim().toLowerCase(),
      );

      if (!remota) {
        remota = await firstValueFrom(
          this.api.creaCartella(locale.nome.trim(), locale.categoria),
        );

        cartelleDisponibili.push(remota);
      }

      corrispondenze.set(locale.id, remota.id);
    }

    const documentiPerId = new Map(
      documenti.map((doc) => [String(doc.id), doc]),
    );

    // Riporta nel database le assegnazioni dei documenti.
    // Se un documento ha già una cartella sul server,
    // non sovrascrive la scelta fatta da altri dispositivi.
    for (const [documentoId, vecchiaCartellaId] of Object.entries(
      dati.assegnazioni,
    )) {
      const documento = documentiPerId.get(documentoId);

      if (!documento) {
        // Il documento potrebbe essere stato eliminato.
        continue;
      }

      const nuovaCartellaId = corrispondenze.get(vecchiaCartellaId);

      if (!nuovaCartellaId) {
        throw new Error(
          'Una vecchia assegnazione fa riferimento a una cartella mancante.',
        );
      }

      const cartella = cartelleDisponibili.find(
        (elemento) => elemento.id === nuovaCartellaId,
      );

      if (
        !cartella ||
        cartella.categoria !== this.categoriaDocumento(documento)
      ) {
        throw new Error(
          'Una vecchia assegnazione non è compatibile con il tipo di documento.',
        );
      }

      if (documento.cartellaId) {
        continue;
      }

      const aggiornato = await firstValueFrom(
        this.api.spostaDocumento(documentoId, nuovaCartellaId),
      );

      documentiPerId.set(documentoId, aggiornato);
    }

    // Solo dopo aver completato tutte le operazioni
    // contrassegna la migrazione come terminata.
    // La copia originale NON viene eliminata.
    localStorage.setItem(this.migrazioneKey, 'completata');

    this.messaggio =
      'Cartelle locali trasferite nel database. ' +
      'Ora sono disponibili anche sugli altri dispositivi.';

    return true;
  }

  // ==========================================================
  // NAVIGAZIONE
  // ==========================================================

  cambiaCategoria(categoria: CategoriaArchivio): void {
    void this.router.navigate(['/archivio-documenti', categoria]);
  }

  modificaDocumento(doc: ArchivioDocumento, dialog: HTMLDialogElement): void {
    if (this.occupato) return;
    this.documentoInModifica = doc.id;
    this.nuovoNomeDocumento = doc.nomeOriginale;
    this.nuovaCartellaDocumento = doc.cartellaId || '';
    this.errore = '';
    dialog.showModal();
  }

  async salvaDocumento(dialog: HTMLDialogElement): Promise<void> {
    const doc = this.documenti.find(
      (file) => file.id === this.documentoInModifica,
    );
    const nome = this.nuovoNomeDocumento.trim();
    if (!doc || !nome || this.occupato) return;
    const cartella = this.nuovaCartellaDocumento || null;
    if (
      cartella &&
      !this.cartelleCategoria.some((item) => item.id === cartella)
    ) {
      this.errore = 'Cartella di destinazione non valida.';
      return;
    }

    this.occupato = true;
    this.errore = '';
    try {
      if (doc.nomeOriginale !== nome) {
        const aggiornato = await firstValueFrom(
          this.api.rinominaDocumento(doc.id, nome),
        );
        this.documenti = this.documenti.map((file) =>
          file.id === doc.id ? aggiornato : file,
        );
      }
      if ((doc.cartellaId || null) !== cartella) {
        const aggiornato = await firstValueFrom(
          this.api.spostaDocumento(doc.id, cartella),
        );
        this.documenti = this.documenti.map((file) =>
          file.id === doc.id ? aggiornato : file,
        );
      }
      this.messaggio = 'Modifiche salvate.';
      dialog.close();
    } catch (error) {
      this.erroreApi(error);
    } finally {
      this.occupato = false;
    }
  }

  apriCartella(cartella: ArchivioCartella): void {
    if (this.cartellaInModificaId === cartella.id) {
      return;
    }

    void this.router.navigate([
      '/archivio-documenti',
      this.categoria,
      'cartella',
      cartella.id,
    ]);
  }

  tornaAlleCartelle(): void {
    void this.router.navigate(['/archivio-documenti', this.categoria]);
  }

  numeroFileCartella(cartellaId: string): number {
    return this.documenti.filter((doc) => doc.cartellaId === cartellaId).length;
  }

  // ==========================================================
  // GESTIONE CARTELLE
  // ==========================================================

  nuovaCartella(dialog: HTMLDialogElement): void {
    if (this.occupato || this.caricamento) {
      return;
    }

    this.annullaModificaCartella();

    this.nomeNuovaCartella = '';
    this.errore = '';
    dialog.showModal();
  }

  creaCartella(dialog: HTMLDialogElement): void {
    if (this.occupato || this.caricamento) {
      return;
    }

    const nome = this.nomeNuovaCartella.trim();

    if (!nome || nome.length > 80) {
      this.errore = 'Inserisci un nome da 1 a 80 caratteri.';
      return;
    }

    const duplicato = this.cartelleCategoria.some(
      (cartella) => cartella.nome.toLowerCase() === nome.toLowerCase(),
    );

    if (duplicato) {
      this.errore = 'Esiste già una cartella con questo nome.';
      return;
    }

    this.occupato = true;
    this.errore = '';

    this.api.creaCartella(nome, this.categoria).subscribe({
      next: (cartella) => {
        this.cartelle = [...this.cartelle, cartella];
        dialog.close();

        this.occupato = false;

        this.messaggio = 'Cartella creata correttamente.';
      },
      error: (error) => {
        this.occupato = false;
        this.erroreApi(error);
      },
    });
  }

  modificaCartella(cartella: ArchivioCartella): void {
    if (this.occupato || this.caricamento) {
      return;
    }

    this.cartellaInModificaId = cartella.id;
    this.nomeCartellaInModifica = cartella.nome;

    this.errore = '';
    this.messaggio = '';
  }

  confermaModificaCartella(cartella: ArchivioCartella): void {
    if (
      this.cartellaInModificaId !== cartella.id ||
      this.occupato ||
      this.caricamento
    ) {
      return;
    }

    const nuovoNome = this.nomeCartellaInModifica.trim();

    if (!nuovoNome || nuovoNome.length > 80) {
      this.errore = 'Il nome deve contenere da 1 a 80 caratteri.';
      return;
    }

    const duplicato = this.cartelle.some(
      (elemento) =>
        elemento.id !== cartella.id &&
        elemento.categoria === cartella.categoria &&
        elemento.nome.toLowerCase() === nuovoNome.toLowerCase(),
    );

    if (duplicato) {
      this.errore = 'Esiste già una cartella con questo nome.';
      return;
    }

    if (cartella.nome === nuovoNome) {
      this.annullaModificaCartella();
      return;
    }

    this.occupato = true;
    this.errore = '';

    this.api.rinominaCartella(cartella.id, nuovoNome).subscribe({
      next: (aggiornata) => {
        this.cartelle = this.cartelle.map((elemento) =>
          elemento.id === aggiornata.id ? aggiornata : elemento,
        );

        this.annullaModificaCartella();
        this.occupato = false;

        this.messaggio = 'Nome della cartella modificato correttamente.';
      },
      error: (error) => {
        this.occupato = false;
        this.erroreApi(error);
      },
    });
  }

  annullaModificaCartella(): void {
    this.cartellaInModificaId = null;
    this.nomeCartellaInModifica = '';
  }

  eliminaCartella(cartella: ArchivioCartella): void {
    if (this.occupato || this.caricamento) {
      return;
    }

    const conferma = confirm(
      `Eliminare la cartella "${cartella.nome}"?\n\n` +
        'I documenti contenuti non verranno eliminati: ' +
        'torneranno nella sezione principale.',
    );

    if (!conferma) {
      return;
    }

    this.occupato = true;
    this.errore = '';

    this.api.eliminaCartella(cartella.id).subscribe({
      next: () => {
        this.cartelle = this.cartelle.filter(
          (elemento) => elemento.id !== cartella.id,
        );

        this.documenti = this.documenti.map((documento) =>
          documento.cartellaId === cartella.id
            ? { ...documento, cartellaId: null }
            : documento,
        );

        if (this.cartellaApertaId === cartella.id) {
          this.cartellaApertaId = null;
        }

        if (this.cartellaInModificaId === cartella.id) {
          this.annullaModificaCartella();
        }

        this.occupato = false;
        this.messaggio = 'Cartella eliminata.';
      },
      error: (error) => {
        this.occupato = false;
        this.erroreApi(error);
      },
    });
  }

  // ==========================================================
  // CARICAMENTO PDF, FOTO E ZIP
  // ==========================================================

  selezionaFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.preparaCaricamento(files);
  }

  trascinaSopra(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (!this.occupato && !this.caricamento) {
      this.trascinamentoAttivo = true;
    }
  }

  trascinaFuori(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    this.trascinamentoAttivo = false;
  }

  async rilasciaFile(event: DragEvent): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    this.trascinamentoAttivo = false;

    if (this.occupato || this.caricamento || this.mostraSelezioneCartella)
      return;

    const files = Array.from(event.dataTransfer?.files ?? []);
    if (!files.length) return;

    const cartella = this.cartellaApertaId;
    const categoriaCorrente = this.categoria;
    const nonCaricati: string[] = [];
    let caricati = 0;
    this.occupato = true;
    this.errore = '';
    this.messaggio = '';

    try {
      for (const file of files) {
        if (this.distrutto) break;
        const categoria = this.categoriaFileCaricabile(file);
        if (!categoria) {
          nonCaricati.push(file.name);
          continue;
        }
        try {
          const destinazione =
            categoria === categoriaCorrente ? cartella : null;
          const documento = await firstValueFrom(
            this.api.carica(file, destinazione),
          );
          this.documenti = [documento, ...this.documenti];
          caricati++;
        } catch (error) {
          if (error instanceof HttpErrorResponse && error.status === 401) {
            this.erroreApi(error);
            return;
          }
          nonCaricati.push(file.name);
        }
      }
      if (caricati) {
        this.messaggio =
          caricati === 1 ? 'File caricato.' : `${caricati} file caricati.`;
      }
      if (nonCaricati.length) {
        const nomi = nonCaricati.slice(0, 3).join(', ');
        const altri = nonCaricati.length - 3;
        this.errore = `File non caricati: ${nomi}${altri > 0 ? ` e altri ${altri}` : ''}.`;
      }
    } finally {
      this.occupato = false;
    }
  }

  private categoriaFileCaricabile(file: File): CategoriaArchivio | null {
    if (file.size <= 0) return null;
    const megabyte = 1024 * 1024;
    if (/\.zip$/i.test(file.name) && file.size <= 100 * megabyte) return 'zip';
    if (file.size > 15 * megabyte) return null;
    if (/\.pdf$/i.test(file.name)) return 'pdf';
    if (/\.(jpe?g|png|webp)$/i.test(file.name)) return 'foto';
    return null;
  }

  private preparaCaricamento(files: File[]): void {
    if (!files.length) return;
    this.errore = '';
    const nonValido = files.find(
      (file) => this.categoriaFileCaricabile(file) !== this.categoria,
    );
    if (nonValido) {
      this.errore = `${nonValido.name}: tipo o dimensione del file non valida per questa sezione.`;
      return;
    }
    this.fileDaCaricare = files;
    this.cartellaDestinazioneId = this.cartellaApertaId || '';
    this.mostraSelezioneCartella = true;
  }

  annullaCaricamento(): void {
    this.fileDaCaricare = [];
    this.mostraSelezioneCartella = false;
    this.cartellaDestinazioneId = '';
  }

  async confermaCaricamento(): Promise<void> {
    if (!this.fileDaCaricare.length || this.occupato || this.caricamento)
      return;
    const destinazione = this.cartellaDestinazioneId || null;
    const quanti = this.fileDaCaricare.length;
    this.occupato = true;
    this.errore = '';
    this.messaggio = '';

    try {
      while (this.fileDaCaricare.length) {
        const documento = await firstValueFrom(
          this.api.carica(this.fileDaCaricare[0], destinazione),
        );
        this.documenti = [documento, ...this.documenti];
        this.fileDaCaricare = this.fileDaCaricare.slice(1);
      }
      this.annullaCaricamento();
      this.messaggio =
        quanti === 1 ? 'File caricato.' : `${quanti} file caricati.`;
    } catch (error) {
      this.erroreApi(error);
    } finally {
      this.occupato = false;
    }
  }

  // ==========================================================
  // DOWNLOAD E ANTEPRIME
  // ==========================================================

  get documentiDaEsportare(): ArchivioDocumento[] {
    const ricerca = this.ricerca.trim().toLowerCase();
    return this.documentiCategoria.filter((doc) => {
      if (this.cartellaApertaId && doc.cartellaId !== this.cartellaApertaId) {
        return false;
      }
      return !ricerca || doc.nomeOriginale.toLowerCase().includes(ricerca);
    });
  }

  scaricaTutto(): void {
    if (this.downloadZipInCorso || this.occupato || this.caricamento) return;

    const ids = this.documentiDaEsportare.map((doc) => String(doc.id));
    if (!ids.length) {
      this.errore = 'Non ci sono file da scaricare.';
      return;
    }

    this.downloadZipInCorso = true;
    this.errore = '';
    this.messaggio = '';

    const categoria = this.categoria;
    const cartellaId = this.cartellaApertaId;
    const nomeBase = this.cartellaAperta?.nome || `archivio-${categoria}`;
    const nomeSicuro =
      nomeBase.replace(/[\\/:*?"<>|]/g, '-').trim() || 'archivio';

    this.api.scaricaZip(ids, categoria, cartellaId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${nomeSicuro}.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        this.downloadZipInCorso = false;
        this.messaggio = `Download ZIP avviato (${ids.length} file).`;
      },
      error: (error) => {
        this.downloadZipInCorso = false;
        this.erroreApi(error);
      },
    });
  }

  scarica(doc: ArchivioDocumento): void {
    this.errore = '';

    this.api.file(String(doc.id)).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const collegamento = document.createElement('a');

        collegamento.href = url;
        collegamento.download = doc.nomeOriginale;

        document.body.appendChild(collegamento);
        collegamento.click();
        collegamento.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (error) => this.erroreApi(error),
    });
  }

  anteprima(doc: ArchivioDocumento): void {
    this.chiudiAnteprima();
    this.errore = '';

    if (
      doc.mimeType !== 'application/pdf' &&
      !doc.mimeType.startsWith('image/')
    ) {
      if (
        doc.mimeType === 'application/zip' ||
        doc.mimeType === 'application/x-zip-compressed'
      ) {
        this.documentoZip = doc;
        this.apriPaginaZip(0);
      } else {
        this.errore =
          'Per i file ZIP è disponibile il download, non l’anteprima.';
      }
      return;
    }

    this.richiestaAnteprima = this.api.file(String(doc.id)).subscribe({
      next: (blob) => {
        this.objectUrl = URL.createObjectURL(
          new Blob([blob], { type: doc.mimeType }),
        );

        this.anteprimaUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
          this.objectUrl,
        );

        this.anteprimaNome = doc.nomeOriginale;
        this.anteprimaTipo = doc.mimeType;
      },
      error: (error) => this.erroreApi(error),
    });
  }

  apriPaginaZip(pagina: number): void {
    const doc = this.documentoZip;
    if (!doc || pagina < 0) return;
    this.richiestaAnteprima?.unsubscribe();
    this.richiestaAnteprima = this.api.contenutoZip(doc.id, pagina).subscribe({
      next: (contenuto) => {
        this.anteprimaNome = doc.nomeOriginale;
        this.anteprimaTipo = doc.mimeType;
        this.anteprimaZip = contenuto;
        this.paginaZip = pagina;
      },
      error: (errore) => this.erroreApi(errore),
    });
  }

  chiudiAnteprima(): void {
    this.richiestaAnteprima?.unsubscribe();
    this.anteprimaZip = null;
    this.documentoZip = null;
    this.anteprimaUrl = null;
    this.anteprimaNome = '';
    this.anteprimaTipo = '';

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
    }

    this.objectUrl = null;
  }

  elimina(doc: ArchivioDocumento): void {
    if (this.occupato || this.caricamento) {
      return;
    }

    const conferma = confirm(
      `Eliminare definitivamente "${doc.nomeOriginale}"?`,
    );

    if (!conferma) {
      return;
    }

    this.occupato = true;
    this.errore = '';

    this.api.elimina(String(doc.id)).subscribe({
      next: () => {
        this.chiudiAnteprima();

        const urlMiniatura = this.miniatureUrl[String(doc.id)];
        if (urlMiniatura) {
          URL.revokeObjectURL(urlMiniatura);
          const { [String(doc.id)]: _rimossa, ...altre } = this.miniatureUrl;
          this.miniatureUrl = altre;
        }

        this.documenti = this.documenti.filter(
          (elemento) => elemento.id !== doc.id,
        );

        this.occupato = false;
        this.messaggio = 'Documento eliminato correttamente.';
      },
      error: (error) => {
        this.occupato = false;
        this.erroreApi(error);
      },
    });
  }

  // ==========================================================
  // UTILITÀ
  // ==========================================================

  dimensione(bytes: string): string {
    const n = Number(bytes);

    if (!Number.isFinite(n) || n < 0) {
      return 'Dimensione sconosciuta';
    }

    if (n < 1024) {
      return `${n} B`;
    }

    if (n < 1024 * 1024) {
      return `${(n / 1024).toFixed(1)} KB`;
    }

    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  iconaDocumento(doc: ArchivioDocumento): string {
    if (doc.mimeType === 'application/pdf') {
      return 'pi pi-file-pdf';
    }

    if (doc.mimeType.startsWith('image/')) {
      return 'pi pi-image';
    }

    return 'pi pi-file';
  }

  trackByDocumento(index: number, doc: ArchivioDocumento): string {
    return String(doc.id);
  }

  trackByCartella(index: number, cartella: ArchivioCartella): string {
    return cartella.id;
  }
}

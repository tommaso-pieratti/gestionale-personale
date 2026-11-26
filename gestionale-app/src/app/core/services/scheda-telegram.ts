export function nellaMiniAppTelegram(): boolean {
  return new URL(document.baseURI).pathname === '/gestionale/';
}

export function scaricaScheda(
  nome: string,
  campi: ReadonlyArray<readonly [string, unknown]>,
): void {
  const testo = campi
    .map(([titolo, valore]) => `${titolo} · ${valore ?? '—'}`)
    .join('\n');
  const url = URL.createObjectURL(
    new Blob([testo], { type: 'text/plain;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nome}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

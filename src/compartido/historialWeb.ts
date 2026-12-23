// =============================================================================
// PROTECCIÓN DEL HISTORIAL DEL NAVEGADOR (SOLO WEB)
// -----------------------------------------------------------------------------
// Fallo de Expo Router (global-state/browserHistoryAdapter.js, versión 58.0.33):
// cuando React repite un lote tras una actualización urgente, el router manda dos
// veces el mismo `history.go(-1)`. Protege `push` de esa repetición, pero no `go`.
// Al tocar «Inicio» (vuelve a la primera entrada de la app) mientras cambian los
// datos, el segundo salto SACA de la app a la página que hubiera antes.
// Aquí se ignora un salto hacia atrás que iría más allá de la primera entrada.
// El botón «Atrás» del navegador no usa `history.go`: se puede seguir saliendo.
// Se puede borrar este archivo cuando Expo Router proteja `go`.
// Se carga desde index.js antes que Expo Router y no importa nada.
// =============================================================================

// ¿Hay que ignorar este salto? `estado` es el `history.state` actual y `n` lo que se pide a `go`.
export function saltoSeSaleDeLaApp(estado: unknown, n: number | undefined): boolean {
  // Solo los saltos hacia atrás pueden salirse por el principio.
  if (n === undefined || !(n < 0)) return false;
  // El router guarda { id: '<clave>:<n>' }.
  const id = (estado as { id?: unknown } | null | undefined)?.id;
  // Sin un id de texto no sabemos dónde estamos.
  if (typeof id !== 'string') return false;
  // El último número: 0 es la primera entrada de la app. Es un contador que no baja al volver atrás,
  // así que nunca es menor que la posición real: un salto legítimo no se bloquea.
  const numero = /:(\d+)$/.exec(id)?.[1];
  // Sin número reconocible, no se toca.
  if (numero === undefined) return false;
  // ¿El destino queda antes de la primera entrada?
  return Number(numero) + n < 0;
}

// Historiales ya protegidos (para no envolver dos veces).
const protegidos = new WeakSet<object>();

// Envuelve `go` una sola vez.
export function protegerHistorial(historial: Pick<History, 'go' | 'state'>): void {
  // Ya está hecho.
  if (protegidos.has(historial)) return;
  // Lo apuntamos.
  protegidos.add(historial);
  // El `go` del navegador.
  const original = historial.go.bind(historial);
  // El protegido.
  historial.go = (n?: number) => {
    // Ignorarlo es seguro: el router espera 100 ms y sigue.
    if (saltoSeSaleDeLaApp(historial.state, n)) return;
    // Todo lo demás, como siempre.
    original(n);
  };
}

// En la app nativa (y sin navegador) no hay `window.history`: no hace nada.
if (typeof window !== 'undefined' && window.history) protegerHistorial(window.history);

// =============================================================================
// MODO PRIVADO · CIFRAS OCULTAS
// -----------------------------------------------------------------------------
// Con el modo privado encendido, todas las cifras de dinero de la app se ven
// como «•••• €» (por ejemplo, para enseñar la app a alguien o usarla en el
// metro). Se enciende con el botón del ojo (en la cabecera de todas las
// pantallas) o en Ajustes. La app recuerda cómo se dejó y, si se elige, puede
// encenderse solo cada vez que se sale de ella.
//
// Las cifras no desaparecen de los datos: solo se dejan de mostrar. Todo pasa
// por useMoneda (src/datos/useMoneda.ts), así que basta con este interruptor
// para que se oculten en todas las pantallas y en las respuestas del asistente.
// =============================================================================

// AppState avisa cuando la app pasa a segundo plano.
import { AppState, type AppStateStatus } from 'react-native';

// Tipo de las monedas y su símbolo.
import { MONEDAS, simboloMoneda, type CodigoMoneda } from '@/compartido/formato';
// Almacén de datos (donde está el interruptor).
import { useAlmacen } from '@/datos/almacen';

// Puntos que sustituyen a una cifra.
export const CIFRA_OCULTA = '••••';

// Importe oculto con el símbolo de la moneda: «•••• €».
export function ocultarImporte(moneda: CodigoMoneda): string {
  // Puntos y el símbolo (el símbolo no dice nada de cuánto dinero hay).
  return `${CIFRA_OCULTA} ${simboloMoneda(moneda)}`;
}

// Un número escrito, con sus separadores de miles y decimales (1.234,56 / 1,234.56 / 30000).
const NUMERO = /\d+(?:[.,]\d+)*/g;

// Tapa las cantidades de dinero de un texto ya escrito (lo usa el asistente). Se tapan los números
// que van junto a una moneda (o «mil», «k»...) y los de 3 cifras o más; los porcentajes y los
// números pequeños («3 cuentas», «día 5») se dejan.
export function taparCifras(texto: string): string {
  // Símbolos y códigos de las monedas de la app, con los caracteres especiales escapados.
  const monedas = ['€', '$', '£', ...MONEDAS.flatMap((m) => [m.codigo, simboloMoneda(m.codigo)])]
    .map((simbolo) => simbolo.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&')) // Escapados.
    .sort((a, b) => b.length - a.length) // Primero los largos («US$» antes que «$»).
    .join('|');
  // Moneda justo después del número (puede haber espacios y el cierre de una negrita).
  const despues = new RegExp(`^(?:\\*\\*)?\\s*(?:\\*\\*)?(?:${monedas}|M€)`);
  // Palabra de dinero justo después (sin distinguir mayúsculas y entera: «5 km» no cuenta).
  const palabra = /^(?:\*\*)?\s*(?:\*\*)?(?:euros?|eur|mil|millón|millones|k|dólar|dólares)(?![a-záéíóúñ])/i;
  // Moneda justo antes del número («$50», «US$ 50»).
  const antes = new RegExp(`(?:${monedas})\\s*(?:\\*\\*)?[-−+]?$`);
  // Revisamos cada número.
  return texto.replace(NUMERO, (numero: string, posicion: number) => {
    // Lo que viene detrás (basta un trozo corto).
    const resto = texto.slice(posicion + numero.length, posicion + numero.length + 16);
    // Los porcentajes se dejan.
    if (/^(?:\*\*)?\s*%/.test(resto)) return numero;
    // ¿Es una cantidad?
    const esImporte = numero.replace(/\D/g, '').length >= 3 || despues.test(resto) || palabra.test(resto) || antes.test(texto.slice(Math.max(0, posicion - 12), posicion));
    // Si lo es, puntos; si no, tal cual.
    return esImporte ? CIFRA_OCULTA : numero;
  });
}

// ¿Está encendido el modo privado ahora mismo?
export function usePrivado(): boolean {
  // Leemos el interruptor del almacén.
  return useAlmacen((estado) => estado.modoPrivado);
}

// Qué hacer cuando la app cambia de estado: al irse a segundo plano, si se eligió «Ocultar las
// cifras al abrir la app», se ocultan ya (así, al volver, se ve igual que al abrirla).
export function alCambiarEstadoApp(estadoApp: AppStateStatus): void {
  // Solo al irse a segundo plano.
  if (estadoApp !== 'background') return;
  // Datos actuales.
  const datos = useAlmacen.getState();
  // Si se eligió, ocultamos las cifras.
  if (datos.privadoAlAbrir && !datos.modoPrivado) datos.cambiarModoPrivado(true);
}

// Empieza a vigilar la app (se llama una vez al arrancar, en src/app/_layout.tsx).
export function iniciarModoPrivadoAlSalir(): void {
  // Escuchamos los cambios de estado de la app.
  AppState.addEventListener('change', alCambiarEstadoApp);
}

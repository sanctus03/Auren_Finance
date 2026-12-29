// =============================================================================
// NOVEDADES DE CADA ACTUALIZACIÓN
// -----------------------------------------------------------------------------
// La lista de lo que trae cada actualización publicada, de la más antigua a la
// más nueva. Al abrir la app salen las que aún no se hayan visto en este
// dispositivo.
//
// REGLA (ver AGENTS.md): toda actualización publicada, en el móvil o en el
// ordenador, añade AL FINAL su entrada, con el número siguiente, 1-6 cambios
// cortos en lenguaje llano y su traducción en compartido/idioma/en.ts.
// Si la versión de app.json no tiene entrada, novedades.test.ts falla.
// =============================================================================

// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Una actualización publicada.
export interface Novedad {
  numero: number; // Creciente: 1, 2, 3... (es lo que se recuerda como «visto»).
  version: string; // La de app.json.
  fecha: string; // Día de publicación ('AAAA-MM-DD').
  titulo: () => string; // Título (función: así sale en el idioma elegido en cada momento).
  cambios: () => string[]; // De 1 a 6 cambios cortos.
}

// Todas, de la más antigua a la más nueva.
export const NOVEDADES: readonly Novedad[] = [
  {
    numero: 1, // Primera entrada.
    version: '2.0.0', // Versión.
    fecha: '2026-12-23', // Día.
    titulo: () => t('Tus datos, en todos tus dispositivos'),
    cambios: () => [
      t('Lo que apuntas en el móvil aparece en el ordenador, y al revés.'),
      t('Entras con tu cuenta y contraseña. Todo viaja cifrado: nadie más puede leerlo.'),
      t('Sin internet puedes seguir trabajando: se sube al volver la conexión.'),
      t('Las cuentas nuevas solo se crean con invitación.'),
      t('Las fotos de los tickets también se sincronizan.'),
      t('Desde ahora, cada actualización te cuenta aquí lo que cambia.'),
    ],
  },
  {
    numero: 2, // Arreglo posterior, sin cambio de versión.
    version: '2.0.0', // Versión.
    fecha: '2026-12-23', // Día.
    titulo: () => t('Movimientos, en orden'), // Título.
    cambios: () => [
      t('La lista de Movimientos va del más reciente al más antiguo.'), // Orden.
      t('Cada día aparece una sola vez.'), // Sin días repetidos.
    ],
  },
  {
    numero: 3, // Cartera de inversión.
    version: '2.1.0', // Versión.
    fecha: '2026-12-29', // Día.
    titulo: () => t('Tu cartera, a precio de mercado'), // Título.
    cambios: () => [
      t('En una cuenta de inversión puedes importar el PDF «X-Ray de Cartera» de MyInvestor.'), // Importar.
      t('También puedes añadir a mano fondos, ETF, acciones o criptomonedas.'), // A mano.
      t('Su valor se actualiza solo con los precios de mercado, en la web app con tu sesión.'), // Precios.
      t('Ves lo que cambió el último día, el reparto y, si pones el precio de compra, la ganancia.'), // Qué se ve.
      t('Para consultar precios solo se envían ISIN o símbolos y la moneda, nunca tus importes.'), // Privacidad.
    ],
  },
  {
    numero: 4, // Transferencias entre cuentas.
    version: '2.2.0', // Versión.
    fecha: '2026-12-29', // Día.
    titulo: () => t('Transferencias entre tus cuentas'), // Título.
    cambios: () => [
      t('Pasa dinero de una cuenta a otra: se resta de una y se suma a la otra.'), // Qué hace.
      t('Está en el botón +, en «Transferencia», y dentro de cada cuenta.'), // Dónde está.
      t('No cuenta como gasto ni como ingreso, así que tus resúmenes no cambian.'), // Totales.
      t('Las verás en Movimientos y en cada cuenta, y puedes editarlas o eliminarlas.'), // Historial.
      t('Para verlas en tus otros dispositivos, recarga o actualiza la app en ellos.'), // Sincronización.
    ],
  },
  {
    numero: 5, // Arreglos de la revisión de seguridad, sin cambio de versión.
    version: '2.2.0', // Versión.
    fecha: '2026-12-29', // Día.
    titulo: () => t('Más seguridad'), // Título.
    cambios: () => [
      t('Hemos revisado a fondo la seguridad de la app: tus datos siguen siendo solo tuyos.'), // Resultado.
      t('Cada cuenta tiene un tope de espacio en la nube, para que ninguna deje sin sitio a las demás.'), // Tope.
      t('Un PDF demasiado largo ya no deja la app congelada.'), // PDF.
    ],
  },
  {
    numero: 6, // Ordenar Inicio en la propia página, sin cambio de versión.
    version: '2.2.0', // Versión.
    fecha: '2026-12-29', // Día.
    titulo: () => t('Ordenar Inicio, más fácil'), // Título.
    cambios: () => [
      t('Ordena Inicio sin salir de Inicio: arrastra las tres rayas (≡) de la esquina de cada bloque.'), // En la página.
      t('Ordenar va mucho más suave, también en «Personalizar Inicio».'), // Fluidez.
      t('En modo automático, todas las pestañas cambian a la vez entre claro y oscuro.'), // Tema.
    ],
  },
];

// El número de la más nueva.
export const ULTIMA_NOVEDAD: number = NOVEDADES[NOVEDADES.length - 1].numero;

// Las que faltan por ver (vista = null: nunca se ha visto ninguna). La más nueva, primero.
export function novedadesPendientes(vista: number | null, lista: readonly Novedad[] = NOVEDADES): Novedad[] {
  // Las de número mayor que la última vista.
  return lista.filter((n) => n.numero > (vista ?? 0)).reverse();
}

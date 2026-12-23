// =============================================================================
// COPIA DE SEGURIDAD · LA COPIA COMPLETA (DATOS + FOTOS DE LOS TICKETS)
// -----------------------------------------------------------------------------
// Une las piezas para que cualquier sitio que haga o recupere copias (la
// tarjeta de Ajustes o la copia automática en la nube) lo haga igual:
//   - Crear: toma los datos actuales de la app y las fotos de los tickets
//     (descifradas solo en memoria) y lo cifra todo junto con la contraseña.
//   - Recuperar: primero guarda las fotos de la copia (cifradas con la llave
//     de este dispositivo) y después sustituye los datos. En ese orden, las
//     fotos ya están cuando los movimientos las piden.
// =============================================================================

// Almacén de datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Fotos de los tickets: leerlas para la copia y guardarlas al recuperar.
import { guardarTicketsDeCopia, idsDeMovimientos, leerTicketsParaCopia, type AdjuntoCopia } from '@/features/tickets/almacenTickets';
// Crear el texto de la copia (cifrada o no) y el tipo de una copia leída.
import { crearTextoCopia, crearTextoCopiaCifrada, type CopiaLeida } from './copia';

// Las fotos de los tickets que van en una copia de esos datos (descifradas solo en memoria; ninguna si aquí
// no hay fotos). La única forma de elegirlas: la usan la copia de Ajustes, la de Dropbox y la copia previa.
export function adjuntosDeCopia(datos: { movimientos: { tickets?: string[] }[] }): Promise<AdjuntoCopia[]> {
  // Las de sus movimientos.
  return leerTicketsParaCopia(idsDeMovimientos(datos.movimientos));
}

// Crea el texto de la copia CIFRADA con todos los datos actuales y las fotos de sus tickets.
export async function crearCopiaCifradaCompleta(ahora: Date, contrasena: string): Promise<string> {
  // Datos actuales de la app.
  const datos = useAlmacen.getState();
  // Fotos de los tickets que usan sus movimientos.
  const adjuntos = await adjuntosDeCopia(datos);
  // Copia cifrada con todo.
  return crearTextoCopiaCifrada(datos, ahora, contrasena, adjuntos);
}

// Crea el texto de una copia SIN cifrar (solo en la app nativa, que no tiene fotos de tickets).
export function crearCopiaSinCifrar(ahora: Date): string {
  // Copia con los datos actuales.
  return crearTextoCopia(useAlmacen.getState(), ahora);
}

// Sustituye los datos de la app por los de una copia ya leída (con sus fotos).
export async function restaurarCopiaCompleta(copia: CopiaLeida): Promise<void> {
  // Primero las fotos (cifradas con la llave de este dispositivo).
  await guardarTicketsDeCopia(copia.adjuntos);
  // Después los datos (las fotos que ya no use ningún movimiento se borran solas).
  useAlmacen.getState().restaurarDatos(copia.datos);
}

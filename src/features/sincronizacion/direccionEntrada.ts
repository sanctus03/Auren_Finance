// =============================================================================
// SINCRONIZACIÓN · RECOGER LO QUE TRAE LA DIRECCIÓN, ANTES QUE NADIE
// -----------------------------------------------------------------------------
// Dos tipos de enlace llegan en el fragmento («…#»):
//   - La invitación: «#invitacion=CÓDIGO».
//   - Los correos de Supabase: «#access_token=…&type=recovery|signup» o
//     «#error_description=…».
// Expo Router, al arrancar, guarda la dirección y la vuelve a escribir: si la
// limpiáramos después, el código o los tokens reaparecerían. Por eso este
// archivo se carga el primero (ver index.js) y no importa nada: recoge lo que
// venga, lo quita de la dirección y lo deja en memoria hasta que se pida.
// Cualquier otro fragmento se deja como está.
// =============================================================================

// El código de invitación recogido y aún sin entregar.
let invitacion: string | null = null;
// Lo del enlace de un correo, recogido y aún sin entregar.
let enlaceDeCorreo: URLSearchParams | null = null;

// Si el fragmento es de los nuestros, lo guarda y lo quita de la dirección.
function recoger(): void {
  // Solo en la web.
  if (typeof location === 'undefined' || !location.hash) return;
  // El fragmento tiene forma de parámetros.
  const datos = new URLSearchParams(location.hash.slice(1));
  // ¿Trae una invitación?
  const codigo = datos.get('invitacion');
  // La guardamos tal como venía.
  if (codigo !== null) invitacion = codigo;
  // ¿Es de un correo de Supabase?
  else if (datos.get('type') || datos.get('error_description')) enlaceDeCorreo = datos;
  // No es nuestro: se queda donde está.
  else return;
  // Limpiamos la dirección (ni el código ni los tokens se quedan a la vista ni en el historial).
  if (typeof history !== 'undefined') history.replaceState(history.state, '', location.pathname + location.search);
}

// Lo que venía al abrir la app.
recoger();

// Con la app ya abierta, el enlace solo cambia el fragmento: se recoge antes de que la navegación lo vea.
if (typeof window !== 'undefined') window.addEventListener?.('popstate', recoger);

// Entrega el código de invitación (una sola vez).
export function tomarInvitacionDeDireccion(): string | null {
  // Por si está en la dirección ahora.
  recoger();
  // El recogido.
  const valor = invitacion;
  // Ya entregado.
  invitacion = null;
  return valor;
}

// Entrega lo del enlace de un correo (una sola vez).
export function tomarEnlaceDeCorreo(): URLSearchParams | null {
  // Por si está en la dirección ahora.
  recoger();
  // El recogido.
  const valor = enlaceDeCorreo;
  // Ya entregado.
  enlaceDeCorreo = null;
  return valor;
}

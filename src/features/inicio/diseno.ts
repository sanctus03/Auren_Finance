// =============================================================================
// INICIO A TU GUSTO · QUÉ BLOQUES SE VEN Y EN QUÉ ORDEN
// -----------------------------------------------------------------------------
// La página de Inicio está hecha de "bloques" (el dinero total, los accesos
// rápidos, tu mes, tus cuentas...). Desde la 1.7 cada persona puede ocultar
// los que no usa y cambiar su orden: se mantiene pulsada la pestaña Inicio (o
// cualquier bloque) o se toca «Personalizar Inicio» al final de la página.
//
// Aquí están la lista de bloques y las funciones "puras" que cambian el
// diseño (subir, bajar, ocultar...). El diseño se guarda con el resto de los
// datos, cifrado, en este dispositivo.
// =============================================================================

// Tipo del nombre de un icono.
import type { NombreIcono } from '@/compartido/componentes/Icono';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Identificadores de los bloques de Inicio.
export type IdBloqueInicio = 'total' | 'accesos' | 'mes' | 'cuentas' | 'objetivos' | 'baldosas' | 'nota';

// Diseño de Inicio: el orden de todos los bloques y los que están ocultos.
export interface DisenoInicio {
  orden: IdBloqueInicio[]; // Todos los bloques, en el orden en que se ven.
  ocultos: IdBloqueInicio[]; // Bloques que no se muestran.
}

// Información de cada bloque para la hoja de personalizar.
export interface InfoBloque {
  id: IdBloqueInicio; // Identificador.
  readonly nombre: string; // Nombre (se traduce al leerlo).
  readonly detalle: string; // Qué muestra (se traduce al leerlo).
  icono: NombreIcono; // Icono.
  fijo: boolean; // true si no se puede ocultar (sí mover).
}

// Bloques en su orden de siempre.
export const BLOQUES_INICIO: InfoBloque[] = [
  { id: 'total', get nombre() { return t('Dinero total'); }, get detalle() { return t('El total de tus cuentas y su evolución'); }, icono: 'wallet', fijo: false }, // Total.
  { id: 'accesos', get nombre() { return t('Accesos rápidos'); }, get detalle() { return t('Gasto, Ingreso, Extracto y Más'); }, icono: 'flash', fijo: false }, // Accesos.
  { id: 'mes', get nombre() { return t('Tu mes'); }, get detalle() { return t('Cuánto puedes gastar, ahorrar e invertir'); }, icono: 'speedometer', fijo: false }, // Tu mes.
  { id: 'cuentas', get nombre() { return t('Tus cuentas'); }, get detalle() { return t('Gráfico de anillo y fichas de cada cuenta'); }, icono: 'card', fijo: false }, // Cuentas.
  { id: 'objetivos', get nombre() { return t('Objetivos de ahorro'); }, get detalle() { return t('Tus metas y cuánto te falta'); }, icono: 'flag', fijo: false }, // Objetivos.
  // El asistente solo se abre desde Inicio, así que este bloque no se puede ocultar.
  { id: 'baldosas', get nombre() { return t('Inversión y asistente'); }, get detalle() { return t('Siempre visible: es el único acceso al asistente'); }, icono: 'sparkles', fijo: true }, // Baldosas.
  { id: 'nota', get nombre() { return t('Nota sobre los saldos'); }, get detalle() { return t('Recuerda que la app no se conecta a tu banco'); }, icono: 'information-circle', fijo: false }, // Nota.
];

// Lista de identificadores válidos (en el orden de siempre).
const IDS: IdBloqueInicio[] = BLOQUES_INICIO.map((b) => b.id);

// Diseño de siempre: todos los bloques en su orden y ninguno oculto.
export const DISENO_INICIAL: DisenoInicio = { orden: IDS, ocultos: [] };

// Busca la información de un bloque.
export function infoBloque(id: IdBloqueInicio): InfoBloque {
  // Siempre existe (el tipo solo admite ids conocidos); si no, el primero.
  return BLOQUES_INICIO.find((b) => b.id === id) ?? BLOQUES_INICIO[0];
}

// ¿Es un id de bloque conocido?
function esBloque(valor: unknown): valor is IdBloqueInicio {
  // Debe estar en la lista.
  return typeof valor === 'string' && (IDS as string[]).includes(valor);
}

// Lee un diseño guardado (o de una copia) y lo deja siempre válido:
//   - quita ids desconocidos o repetidos,
//   - añade los bloques que falten (por ejemplo, uno nuevo de una versión
//     posterior) en su sitio de siempre,
//   - nunca deja oculto un bloque fijo.
export function leerDiseno(valor: unknown): DisenoInicio {
  // Si no es un objeto, el diseño de siempre.
  if (typeof valor !== 'object' || valor === null) return DISENO_INICIAL;
  // Atajo para leer sus campos.
  const datos = valor as { orden?: unknown; ocultos?: unknown };
  // Orden guardado: solo ids conocidos y sin repetir.
  const orden: IdBloqueInicio[] = [];
  // Recorremos lo guardado (si es una lista).
  for (const id of Array.isArray(datos.orden) ? datos.orden : []) if (esBloque(id) && !orden.includes(id)) orden.push(id);
  // Añadimos los que falten justo después del bloque que los precede en el orden de siempre.
  IDS.forEach((id, indice) => {
    // Si ya está, nada.
    if (orden.includes(id)) return;
    // Bloque que va antes en el orden de siempre (si hay).
    const anterior = indice > 0 ? IDS[indice - 1] : null;
    // Posición donde insertarlo: tras el anterior (o al principio).
    const posicion = anterior ? orden.indexOf(anterior) + 1 : 0;
    // Lo insertamos.
    orden.splice(posicion, 0, id);
  });
  // Ocultos: solo ids conocidos, sin repetir y nunca los fijos.
  const ocultos = (Array.isArray(datos.ocultos) ? datos.ocultos : []).filter(
    (id, i, lista): id is IdBloqueInicio => esBloque(id) && !infoBloque(id).fijo && lista.indexOf(id) === i,
  );
  // Diseño limpio.
  return { orden, ocultos };
}

// Bloques que se ven, en su orden.
export function bloquesVisibles(diseno: DisenoInicio): IdBloqueInicio[] {
  // Los del orden que no están ocultos.
  return diseno.orden.filter((id) => !diseno.ocultos.includes(id));
}

// Mueve un bloque una posición arriba (-1) o abajo (+1). Si ya está en el extremo, no cambia nada.
export function moverBloque(diseno: DisenoInicio, id: IdBloqueInicio, direccion: -1 | 1): DisenoInicio {
  // Posición actual.
  const desde = diseno.orden.indexOf(id);
  // Posición nueva.
  const hasta = desde + direccion;
  // Fuera de la lista: sin cambios.
  if (desde < 0 || hasta < 0 || hasta >= diseno.orden.length) return diseno;
  // Copia del orden.
  const orden = [...diseno.orden];
  // Intercambiamos los dos bloques.
  [orden[desde], orden[hasta]] = [orden[hasta], orden[desde]];
  // Diseño nuevo.
  return { ...diseno, orden };
}

// Lleva un bloque a un puesto concreto (al soltarlo tras arrastrar sus tres rayas).
// Si el puesto no existe o es el mismo, no cambia nada.
export function moverBloqueA(diseno: DisenoInicio, id: IdBloqueInicio, hasta: number): DisenoInicio {
  // Puesto actual.
  const desde = diseno.orden.indexOf(id);
  // Sin el bloque, puesto fuera de la lista o el mismo puesto: sin cambios.
  if (desde < 0 || hasta < 0 || hasta >= diseno.orden.length || hasta === desde) return diseno;
  // Orden sin el bloque.
  const orden = diseno.orden.filter((otro) => otro !== id);
  // Lo metemos en su puesto nuevo.
  orden.splice(hasta, 0, id);
  // Diseño nuevo.
  return { ...diseno, orden };
}

// Lleva un bloque visible al puesto «destino» contando SOLO los visibles (arrastrando en Inicio):
// bajando queda justo detrás del que ocupaba ese puesto y subiendo, justo delante. Los ocultos no estorban.
export function moverEntreVisibles(diseno: DisenoInicio, id: IdBloqueInicio, destino: number): DisenoInicio {
  // Bloques que se ven.
  const visibles = bloquesVisibles(diseno);
  // Sin el bloque a la vista o puesto fuera de la lista: sin cambios.
  if (!visibles.includes(id) || !visibles[destino]) return diseno;
  // Su puesto pasa a ser el que tiene, en la lista completa, el bloque que estaba allí.
  return moverBloqueA(diseno, id, diseno.orden.indexOf(visibles[destino]));
}

// Muestra u oculta un bloque (los fijos siempre se ven).
export function cambiarVisible(diseno: DisenoInicio, id: IdBloqueInicio, visible: boolean): DisenoInicio {
  // Un bloque fijo no se puede ocultar.
  if (infoBloque(id).fijo) return diseno;
  // Lista de ocultos sin este bloque.
  const resto = diseno.ocultos.filter((oculto) => oculto !== id);
  // Si se quiere ver, lo quitamos de ocultos; si no, lo añadimos.
  return { ...diseno, ocultos: visible ? resto : [...resto, id] };
}

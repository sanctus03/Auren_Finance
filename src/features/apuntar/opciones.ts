// =============================================================================
// OPCIONES DEL MENÚ "¿QUÉ QUIERES APUNTAR?"
// -----------------------------------------------------------------------------
// Todo lo que se puede crear en la app, reunido en un solo sitio (antes estaba
// repartido: el "+" de Movimientos solo apuntaba gastos, los ingresos sueltos
// y el extracto eran enlaces pequeños, y los fijos y las cuentas estaban en
// otras pestañas). Cada opción dice a qué formulario lleva.
// =============================================================================

// router abre los formularios.
import { router } from 'expo-router';

// Tipo de los nombres de icono.
import type { NombreIcono } from '@/compartido/componentes/Icono';
// Tipo de la paleta (para elegir el color de cada opción).
import type { Colores } from '@/compartido/tema';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';

// Identificadores de las opciones.
export type IdOpcionApuntar = 'gasto' | 'ingreso' | 'transferencia' | 'fijo' | 'mensual' | 'extracto' | 'cuenta' | 'objetivo' | 'presupuesto';

// Una opción del menú.
export interface OpcionApuntar {
  id: IdOpcionApuntar; // Identificador.
  readonly titulo: string; // Nombre (se traduce al leerlo).
  readonly detalle: string; // Explicación corta (se traduce al leerla).
  icono: NombreIcono; // Icono.
  color: (c: Colores) => string; // Color de la opción en la paleta actual.
  abrir: () => void; // Abre su formulario.
}

// Lista de opciones, en el orden en que se ven (las más usadas primero).
export const OPCIONES_APUNTAR: OpcionApuntar[] = [
  {
    id: 'gasto', // Gasto suelto.
    get titulo() { return t('Gasto'); }, // Nombre.
    get detalle() { return t('Algo que has pagado'); }, // Explicación.
    icono: 'arrow-up', // Flecha de salida.
    color: (c) => c.gasto, // Rojo.
    abrir: () => router.push({ pathname: '/movimiento/[id]', params: { id: 'nuevo', tipo: 'gasto' } }), // Formulario de gasto.
  },
  {
    id: 'ingreso', // Ingreso suelto.
    get titulo() { return t('Ingreso'); }, // Nombre.
    get detalle() { return t('Dinero que te ha entrado'); }, // Explicación.
    icono: 'arrow-down', // Flecha de entrada.
    color: (c) => c.ingreso, // Verde.
    abrir: () => router.push({ pathname: '/movimiento/[id]', params: { id: 'nuevo', tipo: 'ingreso' } }), // Formulario de ingreso.
  },
  {
    id: 'transferencia', // Dinero entre cuentas propias.
    get titulo() { return t('Transferencia'); }, // Nombre.
    get detalle() { return t('Mueve dinero entre tus cuentas'); }, // Explicación.
    icono: 'swap-horizontal', // Flechas de ida y vuelta.
    color: (c) => c.primario, // Color de la marca.
    abrir: () => router.push({ pathname: '/transferencia/[id]', params: { id: 'nueva' } }), // Formulario de transferencia.
  },
  {
    id: 'fijo', // Gasto fijo del plan mensual.
    get titulo() { return t('Gasto fijo'); }, // Nombre.
    get detalle() { return t('Se paga cada mes'); }, // Explicación.
    icono: 'repeat', // Flechas en círculo.
    color: (c) => c.aviso, // Naranja.
    abrir: () => router.push({ pathname: '/recurrente/[id]', params: { id: 'nuevo', tipo: 'gasto' } }), // Formulario de fijo.
  },
  {
    id: 'mensual', // Ingreso mensual del plan.
    get titulo() { return t('Ingreso mensual'); }, // Nombre.
    get detalle() { return t('Sueldo, pensión, alquiler...'); }, // Explicación.
    icono: 'briefcase', // Maletín.
    color: (c) => c.ahorro, // Azul.
    abrir: () => router.push({ pathname: '/recurrente/[id]', params: { id: 'nuevo', tipo: 'ingreso' } }), // Formulario de ingreso mensual.
  },
  {
    id: 'extracto', // Importar el extracto del banco.
    get titulo() { return t('Extracto del banco'); }, // Nombre.
    get detalle() { return t('Importa un PDF de una vez'); }, // Explicación.
    icono: 'document-text', // Documento.
    color: (c) => c.inversion, // Morado.
    abrir: () => router.push('/importar-extracto'), // Pantalla de importar.
  },
  {
    id: 'cuenta', // Cuenta nueva.
    get titulo() { return t('Cuenta'); }, // Nombre.
    get detalle() { return t('Banco, ahorro o efectivo'); }, // Explicación.
    icono: 'wallet', // Cartera.
    color: (c) => c.primario, // Color de la marca.
    abrir: () => router.push({ pathname: '/editar-cuenta/[id]', params: { id: 'nueva' } }), // Formulario de cuenta.
  },
  {
    id: 'objetivo', // Objetivo de ahorro (1.7).
    get titulo() { return t('Objetivo'); }, // Nombre.
    get detalle() { return t('Una meta de ahorro'); }, // Explicación.
    icono: 'flag', // Bandera.
    color: (c) => c.ahorro, // Azul del ahorro.
    abrir: () => router.push({ pathname: '/objetivo/[id]', params: { id: 'nuevo' } }), // Formulario de objetivo.
  },
  {
    id: 'presupuesto', // Presupuestos por categoría (1.7).
    get titulo() { return t('Presupuesto'); }, // Nombre.
    get detalle() { return t('Límite al mes por categoría'); }, // Explicación.
    icono: 'speedometer', // Velocímetro.
    color: (c) => c.aviso, // Naranja.
    abrir: () => router.push('/presupuestos'), // Pantalla de presupuestos.
  },
];

// Busca una opción por su identificador.
export function opcionApuntar(id: IdOpcionApuntar): OpcionApuntar {
  // Siempre existe (el tipo solo admite identificadores de la lista).
  return OPCIONES_APUNTAR.find((opcion) => opcion.id === id)!;
}

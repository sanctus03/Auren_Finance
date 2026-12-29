// =============================================================================
// ASISTENTE · BOTÓN "IR A..." DE LAS RESPUESTAS
// -----------------------------------------------------------------------------
// Muchas respuestas terminan con un botón que lleva a la pantalla de la que se
// habla (Resumen, Ajustes, apuntar un gasto...). Aquí está, para cada destino,
// el texto del botón y la ruta a la que lleva.
//
//   - Las pestañas (Inicio, Resumen...) cierran el chat y cambian de pestaña.
//   - El resto (formularios, inversión, extracto) se abren encima del chat:
//     al cerrarlos vuelves a la conversación.
// =============================================================================

// Tipo de las rutas de Expo Router.
import type { Href } from 'expo-router';

// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Tipos del asistente.
import type { Destino } from './tipos';

// Todo lo que hace falta para dibujar y usar el botón.
export interface DatosDestino {
  titulo: string; // Texto del botón.
  ruta: Href; // Pantalla a la que lleva.
  pestana: boolean; // true si es una pestaña (cierra el chat al ir).
}

// Devuelve el botón de un destino.
export function datosDestino(destino: Destino): DatosDestino {
  // Según el destino.
  switch (destino) {
    // Pestañas: cierran el chat.
    case 'inicio':
      return { titulo: t('Ir a Inicio'), ruta: '/', pestana: true }; // Inicio.
    case 'resumen':
      return { titulo: t('Ir a Resumen'), ruta: '/resumen', pestana: true }; // Resumen.
    case 'movimientos':
      return { titulo: t('Ir a Movimientos'), ruta: '/movimientos', pestana: true }; // Movimientos.
    case 'plan':
      return { titulo: t('Ir a Plan'), ruta: '/plan', pestana: true }; // Plan.
    case 'ajustes':
      return { titulo: t('Ir a Ajustes'), ruta: '/configuracion', pestana: true }; // Ajustes.
    // Pantallas que se abren encima del chat.
    case 'inversion':
      return { titulo: t('Inversión y mercados'), ruta: '/inversion', pestana: false }; // Inversión.
    case 'extracto':
      return { titulo: t('Importar extracto'), ruta: '/importar-extracto', pestana: false }; // Extracto.
    case 'nuevaCuenta':
      return { titulo: t('Añadir cuenta'), ruta: { pathname: '/editar-cuenta/[id]', params: { id: 'nueva' } }, pestana: false }; // Cuenta nueva.
    case 'nuevoGasto':
      return { titulo: t('Nuevo gasto'), ruta: { pathname: '/movimiento/[id]', params: { id: 'nuevo', tipo: 'gasto' } }, pestana: false }; // Gasto.
    case 'nuevoIngreso':
      return { titulo: t('Nuevo ingreso'), ruta: { pathname: '/movimiento/[id]', params: { id: 'nuevo', tipo: 'ingreso' } }, pestana: false }; // Ingreso.
    case 'nuevaTransferencia':
      return { titulo: t('Nueva transferencia'), ruta: { pathname: '/transferencia/[id]', params: { id: 'nueva' } }, pestana: false }; // Transferencia.
    case 'nuevoFijo':
      return { titulo: t('Añadir gasto fijo'), ruta: { pathname: '/recurrente/[id]', params: { id: 'nuevo', tipo: 'gasto' } }, pestana: false }; // Gasto fijo.
    case 'nuevoIngresoMensual':
      return { titulo: t('Añadir ingreso mensual'), ruta: { pathname: '/recurrente/[id]', params: { id: 'nuevo', tipo: 'ingreso' } }, pestana: false }; // Ingreso mensual.
    case 'nuevaCategoria':
      return { titulo: t('Nueva categoría'), ruta: { pathname: '/categoria/[id]', params: { id: 'nueva', tipo: 'gasto' } }, pestana: false }; // Categoría.
  }
}

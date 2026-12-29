// =============================================================================
// ALMACÉN DE DATOS (ESTADO GLOBAL DE LA APP)
// -----------------------------------------------------------------------------
// Aquí viven TODOS los datos del usuario: cuentas, movimientos, ingresos
// mensuales, gastos fijos, reparto y ajustes. Cualquier pantalla puede leerlos
// y cambiarlos a través de las "acciones" definidas abajo.
//
// Usamos la librería "zustand" para el estado y su complemento "persist" para
// que los datos se guarden automáticamente en el propio móvil. En la web app se
// guardan CIFRADOS (ver src/features/seguridad); en la app nativa, en
// AsyncStorage. No hay conexión con bancos. Además, en la web se sincronizan
// CIFRADOS entre tus dispositivos (ver features/sincronizacion).
// =============================================================================

// useSyncExternalStore permite a un componente "escuchar" un valor que vive fuera de React.
import { useSyncExternalStore } from 'react';
// create crea el almacén de datos.
import { create } from 'zustand';
// persist guarda el almacén en el dispositivo; createJSONStorage lo convierte en texto.
import { createJSONStorage, persist } from 'zustand/middleware';

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// Utilidades de fechas.
import { mesActual } from '@/compartido/fechas';
// Redondeo a céntimos.
import { redondear } from '@/compartido/formato';
// Tipo de las monedas disponibles.
import type { CodigoMoneda } from '@/compartido/formato';
// Generador de identificadores únicos.
import { crearId } from '@/compartido/utilidades';
// Cartera de inversión: posiciones, precios y sus cálculos.
import { clavePrecio, fijarParticipaciones } from '@/features/cartera/calculos';
import type { Posicion, PrecioMercado, Precios } from '@/features/cartera/tipos';
// Cálculo que ajusta el saldo de las cuentas al apuntar movimientos.
import { aplicarMovimientoACuentas } from '@/features/cuentas/calculos';
// Cálculo de los intereses diarios de las cuentas remuneradas.
import { buscarMovimientoIntereses, calcularIntereses, crearMovimientoIntereses } from '@/features/cuentas/intereses';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Categorías propias: tipo y registro para que todas las pantallas las encuentren.
import { registrarCategoriasPropias, type Categoria } from '@/features/movimientos/categorias';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Periodo elegido: rango de meses.
import { ordenarRango, type RangoMeses } from '@/features/periodo/periodo';
// Funciones para marcar ingresos mensuales y gastos fijos.
import { crearMovimientoDeRecurrente, movimientosDeRecurrente } from '@/features/plan-mensual/calculos';
// Tipo Recurrente.
import type { Recurrente } from '@/features/plan-mensual/tipos';
// Diseño de Inicio (qué bloques se ven y en qué orden) y su valor de siempre.
import { DISENO_INICIAL, type DisenoInicio } from '@/features/inicio/diseno';
// Transferencias entre cuentas: tipo y cálculos.
import { aplicarTransferenciaACuentas, sinCuentas } from '@/features/transferencias/calculos';
import type { Transferencia } from '@/features/transferencias/tipos';
// Tipo Objetivo (metas de ahorro).
import type { Objetivo } from '@/features/objetivos/tipos';
// Presupuestos por categoría: tipo y función que pone o quita un límite.
import { cambiarLimite } from '@/features/presupuestos/calculos';
import type { Presupuesto } from '@/features/presupuestos/tipos';
// Tipos y valor inicial del reparto.
import { REPARTO_INICIAL, type BaseReparto, type Reparto } from '@/features/reparto/tipos';
// Conflictos de la sincronización y la parte de los datos que se sincroniza (solo tipos).
import type { Conflicto, DatosSincronizables } from '@/features/sincronizacion/tipos';
// Tipo de la apariencia (modo claro, oscuro o automático). Solo el tipo, para no crear dependencias circulares.
import type { Apariencia } from '@/compartido/tema';
// Idiomas de la app y lectura del idioma guardado.
import { leerIdioma, type Idioma } from '@/compartido/idioma/idiomas';
// Dónde se guardan los datos (cifrados en la web).
import { crearAlmacenamientoDatos } from '@/features/seguridad/almacenamiento';
// Copia de la apariencia y el idioma para la pantalla de bloqueo.
import { guardarPreferencias, leerPreferencias } from '@/features/seguridad/preferencias';
// Estado del bloqueo (para avisar si los datos cifrados no se pueden leer).
import { useSeguridad } from '@/features/seguridad/seguridad';
// Datos de ejemplo para probar la app.
import { crearDatosEjemplo } from './datosEjemplo';
// Adaptación de los datos guardados con versiones anteriores de la app.
import { leerApariencia, migrarDatos, VERSION_DATOS } from './migraciones';
// Traducción de los textos de la pantalla al idioma elegido.
import { fijarIdioma, t } from '@/compartido/idioma/traducir';

// -----------------------------------------------------------------------------
// Forma de los datos guardados
// -----------------------------------------------------------------------------
export interface DatosGuardados {
  cuentas: Cuenta[]; // Cuentas bancarias y efectivo.
  movimientos: Movimiento[]; // Gastos e ingresos apuntados.
  recurrentes: Recurrente[]; // Ingresos mensuales y gastos fijos.
  reparto: Reparto; // Secciones del reparto (gasto, ahorro, inversión y las personalizadas).
  baseReparto: BaseReparto; // Sobre qué se aplican los porcentajes.
  moneda: CodigoMoneda; // Moneda con la que se muestran los importes.
  apariencia: Apariencia; // Modo claro, oscuro o automático (sigue al móvil).
  idioma: Idioma; // Idioma de la app (español o inglés).
  categoriasPropias: Categoria[]; // Categorías de gasto o ingreso creadas por el usuario.
  // ----- Novedades de la 1.7 -----
  objetivos: Objetivo[]; // Objetivos de ahorro (metas con cantidad y fecha).
  presupuestos: Presupuesto[]; // Límites al mes por categoría de gasto.
  suscripcionesIgnoradas: string[]; // Suscripciones detectadas (y avisos de subida) que el usuario ha descartado.
  inicio: DisenoInicio; // Qué bloques de Inicio se ven y en qué orden.
  privadoAlAbrir: boolean; // Si es true, la app se abre con las cifras ocultas (modo privado).
  // ----- Cartera de inversión (2.1) -----
  posiciones: Posicion[]; // Inversiones (fondos, acciones...) de las cuentas de inversión.
  // ----- Transferencias entre cuentas (2.2) -----
  transferencias: Transferencia[]; // Dinero que pasa de una cuenta a otra (ni gasto ni ingreso).
  // ----- Sincronización -----
  conflictos: Conflicto[]; // Cambios dobles pendientes de que el usuario elija (no van en las copias de seguridad).
}

// -----------------------------------------------------------------------------
// Acciones: las únicas funciones que pueden cambiar los datos
// -----------------------------------------------------------------------------
// Cómo queda la cuenta de un extracto al importarlo.
export interface CambioCuentaExtracto {
  cuentaId: string; // Cuenta del extracto.
  saldo: number; // Saldo nuevo de la cuenta.
  numero: string | null; // Últimas 4 cifras del IBAN del extracto (si se han encontrado).
  iban: string | null; // IBAN completo del extracto (si viene sin tapar), para guardarlo si la cuenta no lo tiene.
  hasta: string | null; // Último día del extracto.
}

interface Acciones {
  guardarCuenta: (cuenta: Cuenta) => void; // Crea o actualiza una cuenta.
  eliminarCuenta: (id: string) => void; // Borra una cuenta.
  aplicarIntereses: (hoy: string) => void; // Suma los intereses diarios pendientes de las cuentas remuneradas.
  guardarMovimiento: (movimiento: Movimiento) => void; // Crea o actualiza un movimiento.
  eliminarMovimiento: (id: string) => void; // Borra un movimiento.
  // Añade los movimientos de un extracto (sin tocar saldos) y, si se indica, pone el saldo final del banco.
  importarMovimientos: (movimientos: Movimiento[], cuenta?: CambioCuentaExtracto) => void; // Añade lo importado de un extracto.
  deshacerImportacion: (ids: string[], cuentaAnterior?: Cuenta) => void; // Quita lo importado y deja la cuenta como estaba.
  guardarRecurrente: (recurrente: Recurrente) => void; // Crea o actualiza un ingreso/gasto fijo.
  eliminarRecurrente: (id: string) => void; // Borra un ingreso/gasto fijo.
  marcarRecurrente: (recurrenteId: string, mes: string, marcado: boolean) => void; // Cobrado/pagado.
  cambiarReparto: (reparto: Reparto) => void; // Cambia las secciones y sus porcentajes.
  cambiarBaseReparto: (base: BaseReparto) => void; // Cambia la base de los porcentajes.
  cambiarMoneda: (moneda: CodigoMoneda) => void; // Cambia la moneda.
  cambiarApariencia: (apariencia: Apariencia) => void; // Cambia entre modo claro, oscuro o automático.
  cambiarIdioma: (idioma: Idioma) => void; // Cambia el idioma de la app.
  cambiarMes: (mes: string) => void; // Cambia el mes que se está viendo (y quita el rango).
  cambiarRango: (desde: string, hasta: string) => void; // Elige varios meses seguidos (de "desde" a "hasta").
  guardarCategoria: (categoria: Categoria) => void; // Crea o actualiza una categoría propia.
  eliminarCategoria: (id: string) => void; // Borra una categoría propia (sus movimientos pasan a "Otros").
  guardarObjetivo: (objetivo: Objetivo) => void; // Crea o actualiza un objetivo de ahorro.
  eliminarObjetivo: (id: string) => void; // Borra un objetivo de ahorro.
  apartarEnObjetivo: (id: string, importe: number) => void; // Suma (o resta, si es negativo) dinero apartado a un objetivo.
  celebrarHito: (id: string, hito: number) => void; // Apunta que ya se celebró un hito (25 %, 50 %...) del objetivo.
  cambiarPresupuesto: (categoriaId: string, limite: number | null) => void; // Pone, cambia o quita el límite de una categoría.
  ignorarSuscripcion: (clave: string) => void; // Descarta una suscripción detectada (o un aviso de subida).
  convertirEnFijo: (recurrente: Recurrente, movimientoIds: string[]) => void; // Crea un gasto fijo desde una suscripción y le enlaza sus cargos.
  cambiarDisenoInicio: (diseno: DisenoInicio) => void; // Cambia qué bloques de Inicio se ven y su orden.
  guardarPosicion: (posicion: Posicion, restarDelEfectivo?: number) => void; // Crea o actualiza una inversión (y, si se pide, resta su valor del efectivo).
  eliminarPosicion: (id: string) => void; // Borra una inversión.
  reemplazarCartera: (cuentaId: string, posiciones: Posicion[], saldoEfectivo: number) => void; // Sustituye la cartera de una cuenta y su efectivo.
  aplicarPrecios: (nuevos: PrecioMercado[]) => void; // Guarda los precios recién consultados.
  cambiarModoPrivado: (privado: boolean) => void; // Oculta o muestra las cifras ahora mismo.
  cambiarPrivadoAlAbrir: (privado: boolean) => void; // Elige si la app se abre con las cifras ocultas.
  guardarTransferencia: (transferencia: Transferencia) => void; // Crea o actualiza una transferencia (y mueve el dinero).
  eliminarTransferencia: (id: string) => void; // Borra una transferencia y devuelve el dinero.
  cargarDatosEjemplo: () => void; // Rellena la app con datos de prueba.
  restaurarDatos: (datos: DatosGuardados) => void; // Sustituye todo por los datos de una copia de seguridad.
  borrarTodo: () => void; // Elimina todos los datos.
  aplicarSincronizados: (datos: DatosSincronizables) => void; // Sustituye la parte sincronizada con lo que dice el motor.
}

// El estado completo: datos guardados + periodo que se está viendo + modo privado + precios + acciones.
// mesSeleccionado es el mes elegido; rango, si se eligieron varios meses (null = un solo mes).
// modoPrivado indica si las cifras están ocultas ahora mismo (el ojo). Se guarda en el dispositivo,
// así la app se abre como se dejó; no forma parte de DatosGuardados (ver partialize).
// precios son los últimos precios de mercado consultados: también son solo de este dispositivo.
export type EstadoApp = DatosGuardados & { mesSeleccionado: string; rango: RangoMeses | null; modoPrivado: boolean; precios: Precios } & Acciones;

// Datos con los que arranca la app la primera vez (todo vacío).
export const DATOS_INICIALES: DatosGuardados = {
  cuentas: [], // Sin cuentas.
  movimientos: [], // Sin movimientos.
  recurrentes: [], // Sin ingresos ni gastos fijos.
  reparto: REPARTO_INICIAL, // 70 % gasto, 20 % ahorro, 10 % inversión.
  baseReparto: 'ingresos', // Los porcentajes se aplican sobre todos los ingresos.
  moneda: 'EUR', // Euros por defecto.
  apariencia: 'sistema', // Automático: sigue el modo claro u oscuro del móvil.
  idioma: leerIdioma(undefined), // El idioma del móvil si es uno de los disponibles (si no, español).
  categoriasPropias: [], // Sin categorías propias.
  objetivos: [], // Sin objetivos de ahorro.
  presupuestos: [], // Sin límites por categoría.
  suscripcionesIgnoradas: [], // Ninguna suscripción descartada.
  inicio: DISENO_INICIAL, // Inicio con todos sus bloques en el orden de siempre.
  privadoAlAbrir: false, // La app se abre con las cifras a la vista.
  posiciones: [], // Sin inversiones.
  transferencias: [], // Sin transferencias.
  conflictos: [], // Sin conflictos por revisar.
};

// Copia de la apariencia y el idioma guardada aparte (para la pantalla de bloqueo, antes de descifrar).
const preferencias = leerPreferencias();

// Función auxiliar: sustituye un elemento con el mismo id o lo añade si es nuevo.
function reemplazarOAnadir<T extends { id: string }>(lista: T[], elemento: T): T[] {
  // Comprobamos si ya existe un elemento con ese id.
  const existe = lista.some((actual) => actual.id === elemento.id);
  // Si existe, lo sustituimos; si no, lo añadimos al final.
  return existe ? lista.map((actual) => (actual.id === elemento.id ? elemento : actual)) : [...lista, elemento];
}

// -----------------------------------------------------------------------------
// Identificadores de lo que la app crea sola
// -----------------------------------------------------------------------------
// Dos dispositivos que apunten lo mismo (intereses de un mes, cobro de un fijo) deben usar el mismo id,
// para que al sincronizar sea UN movimiento y no dos (ver docs/sincronizacion.md).

// Id del movimiento de intereses de una cuenta en un mes ('AAAA-MM').
export const idIntereses = (cuentaId: string, mes: string) => `intereses-${cuentaId}-${mes}`;
// Id del cobro o pago de un ingreso mensual o gasto fijo en un mes.
export const idFijo = (recurrenteId: string, mes: string) => `fijo-${recurrenteId}-${mes}`;

// Devuelve el id fijo si está libre; si ya lo usa otro movimiento (por ejemplo, le cambiaron la fecha
// a mano), uno nuevo, para no sustituir nunca un movimiento existente.
function idLibre(movimientos: Movimiento[], id: string): string {
  // ¿Lo tiene ya algún movimiento?
  return movimientos.some((m) => m.id === id) ? crearId() : id;
}

// -----------------------------------------------------------------------------
// Creación del almacén
// -----------------------------------------------------------------------------
// useAlmacen es un "hook": las pantallas lo llaman para leer datos y acciones.
export const useAlmacen = create<EstadoApp>()(
  // persist hace que los datos se guarden y se recuperen solos del dispositivo.
  persist(
    // set sirve para cambiar el estado; get para leerlo dentro de las acciones.
    (set, get) => ({
      // Empezamos con los datos iniciales...
      ...DATOS_INICIALES,
      // ...pero con la apariencia y el idioma de la copia (así la pantalla de bloqueo ya sale como la elegiste).
      apariencia: leerApariencia(preferencias.apariencia),
      // Idioma de la copia (o el del móvil).
      idioma: leerIdioma(preferencias.idioma),
      // Al abrir la app se muestra el mes actual.
      mesSeleccionado: mesActual(),
      // Sin rango: se ve un solo mes.
      rango: null,
      // Cifras a la vista hasta que se carguen los datos (entonces manda lo guardado, o privadoAlAbrir).
      modoPrivado: false,
      // Sin precios hasta consultarlos.
      precios: {},

      // ----- CUENTAS -----
      // Guarda una cuenta nueva o los cambios de una existente.
      guardarCuenta: (cuenta) => set((estado) => ({ cuentas: reemplazarOAnadir(estado.cuentas, cuenta) })),

      // Borra una cuenta. Los movimientos y recurrentes que la usaban quedan "sin cuenta".
      eliminarCuenta: (id) =>
        set((estado) => ({
          // Quitamos la cuenta de la lista.
          cuentas: estado.cuentas.filter((cuenta) => cuenta.id !== id),
          // Su cartera de inversión desaparece con ella.
          posiciones: estado.posiciones.filter((p) => p.cuentaId !== id),
          // En sus transferencias ese lado queda vacío; la otra cuenta conserva su saldo.
          transferencias: sinCuentas(estado.transferencias, (cuentaId) => cuentaId !== id),
          // Desvinculamos los movimientos que apuntaban a esa cuenta.
          movimientos: estado.movimientos.map((m) => (m.cuentaId === id ? { ...m, cuentaId: null } : m)),
          // Desvinculamos los ingresos mensuales y gastos fijos que la usaban.
          recurrentes: estado.recurrentes.map((r) => (r.cuentaId === id ? { ...r, cuentaId: null } : r)),
          // Los objetivos que vivían en esa cuenta pasan a contar solo lo apartado a mano.
          objetivos: estado.objetivos.map((o) => (o.cuentaId === id ? { ...o, cuentaId: null } : o)),
        })),

      // Suma a las cuentas remuneradas los intereses de los días que faltan (hasta ayer).
      // Los intereses de cada mes se apuntan en un único movimiento de ingreso que se va actualizando.
      aplicarIntereses: (hoy) => {
        // Recorremos las cuentas tal como están ahora.
        for (const cuenta of get().cuentas) {
          // Calculamos sus intereses pendientes (null si no es remunerada o está al día).
          const resultado = calcularIntereses(cuenta, hoy);
          // Si no hay nada que calcular, pasamos a la siguiente.
          if (!resultado) continue;
          // Para cada mes con intereses...
          for (const pago of resultado.pagos) {
            // ...buscamos si ya existe el movimiento de intereses de ese mes.
            const existente = buscarMovimientoIntereses(get().movimientos, cuenta.id, pago.mes);
            // Si existe, le sumamos lo nuevo; si no, lo creamos. guardarMovimiento ajusta el saldo.
            get().guardarMovimiento(
              existente
                ? { ...existente, importe: redondear(existente.importe + pago.importe), fecha: pago.ultimaFecha } // Actualizado.
                : crearMovimientoIntereses(cuenta, pago, idLibre(get().movimientos, idIntereses(cuenta.id, pago.mes))), // Nuevo (con id fijo).
            );
          }
          // Guardamos hasta qué día está calculado y la fracción de céntimo pendiente.
          set((estado) => ({
            cuentas: estado.cuentas.map((c) =>
              // Solo cambiamos esta cuenta.
              c.id === cuenta.id ? { ...c, interesesHasta: resultado.interesesHasta, restoIntereses: resultado.resto } : c,
            ),
          }));
        }
      },

      // ----- MOVIMIENTOS -----
      // Guarda un movimiento y actualiza el saldo de su cuenta.
      guardarMovimiento: (movimiento) =>
        set((estado) => {
          // Buscamos si el movimiento ya existía (es una edición).
          const anterior = estado.movimientos.find((m) => m.id === movimiento.id);
          // Partimos de las cuentas actuales.
          let cuentas = estado.cuentas;
          // Si existía, primero deshacemos su efecto antiguo en el saldo.
          if (anterior) cuentas = aplicarMovimientoACuentas(cuentas, anterior, -1);
          // Después aplicamos el efecto del movimiento nuevo.
          cuentas = aplicarMovimientoACuentas(cuentas, movimiento, 1);
          // Guardamos el movimiento y las cuentas actualizadas.
          return { cuentas, movimientos: reemplazarOAnadir(estado.movimientos, movimiento) };
        }),

      // Borra un movimiento y devuelve su efecto al saldo de la cuenta.
      eliminarMovimiento: (id) =>
        set((estado) => {
          // Buscamos el movimiento a borrar.
          const movimiento = estado.movimientos.find((m) => m.id === id);
          // Si no existe, no hacemos nada.
          if (!movimiento) return {};
          // Deshacemos su efecto en la cuenta y lo quitamos de la lista.
          return {
            cuentas: aplicarMovimientoACuentas(estado.cuentas, movimiento, -1), // Saldo corregido.
            movimientos: estado.movimientos.filter((m) => m.id !== id), // Lista sin él.
          };
        }),

      // ----- TRANSFERENCIAS ENTRE CUENTAS -----
      // Guarda una transferencia: deshace el efecto que tuviera y aplica el nuevo.
      guardarTransferencia: (transferencia) =>
        set((estado) => {
          // ¿Ya existía? (es una edición).
          const anterior = estado.transferencias.find((x) => x.id === transferencia.id);
          // Cuentas sin el efecto antiguo.
          const sinAnterior = anterior ? aplicarTransferenciaACuentas(estado.cuentas, anterior, -1) : estado.cuentas;
          // Guardamos la transferencia y las cuentas con el efecto nuevo.
          return {
            cuentas: aplicarTransferenciaACuentas(sinAnterior, transferencia, 1), // Saldos al día.
            transferencias: reemplazarOAnadir(estado.transferencias, transferencia), // Lista al día.
          };
        }),

      // Borra una transferencia y devuelve el dinero a las dos cuentas.
      eliminarTransferencia: (id) =>
        set((estado) => {
          // Buscamos la que se borra.
          const transferencia = estado.transferencias.find((x) => x.id === id);
          // Si no existe, no hacemos nada.
          if (!transferencia) return {};
          // Deshacemos su efecto y la quitamos.
          return {
            cuentas: aplicarTransferenciaACuentas(estado.cuentas, transferencia, -1), // Saldos corregidos.
            transferencias: estado.transferencias.filter((x) => x.id !== id), // Lista sin ella.
          };
        }),

      // Añade los movimientos importados de un extracto y pone al día su cuenta: el saldo
      // ya calculado (ver features/extractos/cuenta.ts), el número de cuenta del extracto
      // (para reconocerla la próxima vez) y la fecha del extracto más reciente.
      importarMovimientos: (nuevos, cambio) =>
        set((estado) => ({
          // Añadimos los movimientos nuevos al final de la lista.
          movimientos: [...estado.movimientos, ...nuevos],
          // Actualizamos la cuenta del extracto (si la hay).
          cuentas: cambio
            ? estado.cuentas.map((c) =>
                c.id === cambio.cuentaId
                  ? {
                      ...c, // Resto de datos igual.
                      saldo: cambio.saldo, // Saldo nuevo.
                      numeroExtracto: cambio.numero ?? c.numeroExtracto, // Número de cuenta del extracto.
                      iban: c.iban || cambio.iban || undefined, // IBAN (si la cuenta no tenía, el del extracto).
                      // Fecha del extracto más reciente (la mayor de las dos).
                      extractoHasta: cambio.hasta && (!c.extractoHasta || cambio.hasta > c.extractoHasta) ? cambio.hasta : c.extractoHasta,
                    }
                  : c,
              )
            : estado.cuentas,
        })),

      // Deshace una importación: borra esos movimientos y devuelve la cuenta a como estaba.
      deshacerImportacion: (ids, cuentaAnterior) =>
        set((estado) => ({
          // Quitamos los movimientos importados.
          movimientos: estado.movimientos.filter((m) => !ids.includes(m.id)),
          // Ponemos la cuenta como estaba antes de importar.
          cuentas: cuentaAnterior ? estado.cuentas.map((c) => (c.id === cuentaAnterior.id ? cuentaAnterior : c)) : estado.cuentas,
        })),

      // ----- INGRESOS MENSUALES Y GASTOS FIJOS -----
      // Guarda un ingreso mensual o gasto fijo, nuevo o editado.
      guardarRecurrente: (recurrente) =>
        set((estado) => ({ recurrentes: reemplazarOAnadir(estado.recurrentes, recurrente) })),

      // Borra un ingreso mensual o gasto fijo. Los cobros/pagos ya apuntados se conservan
      // como movimientos normales, porque ese dinero sí se movió.
      eliminarRecurrente: (id) =>
        set((estado) => ({
          // Quitamos el recurrente de la lista.
          recurrentes: estado.recurrentes.filter((r) => r.id !== id),
          // Sus movimientos pasan a ser movimientos sueltos.
          movimientos: estado.movimientos.map((m) => (m.recurrenteId === id ? { ...m, recurrenteId: null } : m)),
        })),

      // Marca (o desmarca) un ingreso mensual como cobrado o un gasto fijo como pagado.
      marcarRecurrente: (recurrenteId, mes, marcado) => {
        // Leemos el estado actual.
        const estado = get();
        // Movimientos que ya existen para ese recurrente en ese mes.
        const existentes = movimientosDeRecurrente(estado.movimientos, recurrenteId, mes);
        // Si hay que marcarlo y aún no lo está...
        if (marcado && existentes.length === 0) {
          // Buscamos el recurrente.
          const recurrente = estado.recurrentes.find((r) => r.id === recurrenteId);
          // Si existe, creamos su movimiento real (que también ajusta el saldo de la cuenta).
          if (recurrente) estado.guardarMovimiento(crearMovimientoDeRecurrente(recurrente, mes, idLibre(estado.movimientos, idFijo(recurrente.id, mes))));
        }
        // Si hay que desmarcarlo, borramos sus movimientos de ese mes (y se corrige el saldo).
        if (!marcado) existentes.forEach((m) => estado.eliminarMovimiento(m.id));
      },

      // ----- REPARTO Y AJUSTES -----
      // Cambia los porcentajes de gasto, ahorro e inversión.
      cambiarReparto: (reparto) => set({ reparto }),
      // Cambia la base sobre la que se aplican los porcentajes.
      cambiarBaseReparto: (baseReparto) => set({ baseReparto }),
      // Cambia la moneda.
      cambiarMoneda: (moneda) => set({ moneda }),
      // Cambia la apariencia (claro, oscuro o automático).
      cambiarApariencia: (apariencia) => set({ apariencia }),
      // Cambia el idioma.
      cambiarIdioma: (idioma) => set({ idioma }),
      // Cambia el mes que se está consultando (se ve un solo mes: sin rango).
      cambiarMes: (mesSeleccionado) => set({ mesSeleccionado, rango: null }),
      // Elige varios meses seguidos. Si es el mismo mes, es como elegir ese mes.
      cambiarRango: (desde, hasta) => {
        // Ordenamos los extremos por si vienen al revés.
        const rango = ordenarRango(desde, hasta);
        // El mes elegido pasa a ser el último del rango; si es un solo mes, sin rango.
        set({ mesSeleccionado: rango.hasta, rango: rango.desde === rango.hasta ? null : rango });
      },

      // ----- CATEGORÍAS PROPIAS -----
      // Guarda una categoría propia nueva o los cambios de una existente.
      guardarCategoria: (categoria) =>
        set((estado) => ({ categoriasPropias: reemplazarOAnadir(estado.categoriasPropias, { ...categoria, propia: true }) })),
      // Borra una categoría propia: sus movimientos e ingresos/gastos fijos pasan a "Otros gastos" u "Otros ingresos".
      eliminarCategoria: (id) =>
        set((estado) => {
          // Categoría a borrar.
          const categoria = estado.categoriasPropias.find((c) => c.id === id);
          // Si no existe, no hacemos nada.
          if (!categoria) return {};
          // Categoría que la sustituye.
          const sustituta = categoria.tipo === 'gasto' ? 'otros-gastos' : 'otros-ingresos';
          // Quitamos la categoría y cambiamos la de lo que la usaba.
          return {
            categoriasPropias: estado.categoriasPropias.filter((c) => c.id !== id), // Lista sin ella.
            movimientos: estado.movimientos.map((m) => (m.categoriaId === id ? { ...m, categoriaId: sustituta } : m)), // Movimientos.
            recurrentes: estado.recurrentes.map((r) => (r.categoriaId === id ? { ...r, categoriaId: sustituta } : r)), // Fijos.
            presupuestos: estado.presupuestos.filter((p) => p.categoriaId !== id), // Su límite desaparece.
          };
        }),

      // ----- OBJETIVOS DE AHORRO -----
      // Guarda un objetivo nuevo o los cambios de uno existente.
      guardarObjetivo: (objetivo) => set((estado) => ({ objetivos: reemplazarOAnadir(estado.objetivos, objetivo) })),
      // Borra un objetivo (el dinero sigue donde estaba: en su cuenta o donde lo tuvieras).
      eliminarObjetivo: (id) => set((estado) => ({ objetivos: estado.objetivos.filter((o) => o.id !== id) })),
      // Suma (o resta) dinero apartado a mano; nunca baja de 0.
      apartarEnObjetivo: (id, importe) =>
        set((estado) => ({
          // Solo cambia ese objetivo.
          objetivos: estado.objetivos.map((o) => (o.id === id ? { ...o, ahorrado: redondear(Math.max(0, o.ahorrado + importe)) } : o)),
        })),
      // Apunta el último hito celebrado (para no volver a celebrarlo).
      celebrarHito: (id, hito) =>
        set((estado) => ({ objetivos: estado.objetivos.map((o) => (o.id === id ? { ...o, hito: Math.max(o.hito, hito) } : o)) })),

      // ----- PRESUPUESTOS POR CATEGORÍA -----
      // Pone, cambia o quita (null) el límite al mes de una categoría de gasto.
      cambiarPresupuesto: (categoriaId, limite) =>
        set((estado) => ({ presupuestos: cambiarLimite(estado.presupuestos, categoriaId, limite) })),

      // ----- SUSCRIPCIONES DETECTADAS -----
      // Descarta una suscripción detectada (o un aviso de subida): no se vuelve a proponer.
      ignorarSuscripcion: (clave) =>
        set((estado) => ({
          // La añadimos si no estaba (como mucho guardamos las 300 últimas).
          suscripcionesIgnoradas: estado.suscripcionesIgnoradas.includes(clave)
            ? estado.suscripcionesIgnoradas
            : [...estado.suscripcionesIgnoradas, clave].slice(-300),
        })),
      // Crea el gasto fijo de una suscripción y enlaza con él sus cargos de cada mes: así esos
      // meses cuentan como "pagado" y el cargo no se suma dos veces (como fijo y como gasto suelto).
      // Enlazar no cambia ningún saldo.
      convertirEnFijo: (recurrente, movimientoIds) =>
        set((estado) => ({
          // Añadimos el gasto fijo.
          recurrentes: reemplazarOAnadir(estado.recurrentes, recurrente),
          // Enlazamos sus cargos.
          movimientos: estado.movimientos.map((m) => (movimientoIds.includes(m.id) ? { ...m, recurrenteId: recurrente.id } : m)),
        })),

      // ----- CARTERA DE INVERSIÓN -----
      // Guarda una inversión nueva o los cambios de una existente. `restarDelEfectivo` es lo que ya estaba
      // contado en el saldo de su cuenta: se quita de él en el mismo paso, sin bajar de 0.
      guardarPosicion: (posicion, restarDelEfectivo = 0) =>
        set((estado) => ({
          // La inversión, nueva o cambiada.
          posiciones: reemplazarOAnadir(estado.posiciones, posicion),
          // El efectivo de su cuenta, solo si hay algo que restar y algo de lo que restarlo.
          cuentas: restarDelEfectivo > 0 ? estado.cuentas.map((c) => (c.id === posicion.cuentaId && c.saldo > 0 ? { ...c, saldo: Math.max(0, redondear(c.saldo - restarDelEfectivo)) } : c)) : estado.cuentas,
        })),
      // Borra una inversión.
      eliminarPosicion: (id) => set((estado) => ({ posiciones: estado.posiciones.filter((p) => p.id !== id) })),
      // Sustituye las inversiones de una cuenta (al importar el informe) y pone su efectivo.
      reemplazarCartera: (cuentaId, posiciones, saldoEfectivo) =>
        set((estado) => ({
          // Las de otras cuentas se quedan; las de esta, las nuevas.
          posiciones: [...estado.posiciones.filter((p) => p.cuentaId !== cuentaId), ...posiciones],
          // El saldo de la cuenta pasa a ser solo su efectivo.
          cuentas: estado.cuentas.map((c) => (c.id === cuentaId ? { ...c, saldo: saldoEfectivo } : c)),
        })),
      // Mezcla los precios recién consultados y calcula las participaciones que faltaran.
      aplicarPrecios: (nuevos) =>
        set((estado) => {
          // Los que había más los nuevos.
          const mezcla: Precios = { ...estado.precios, ...Object.fromEntries(nuevos.map((p) => [p.clave, p])) };
          // Claves que usa alguna inversión.
          const usadas = new Set(estado.posiciones.map(clavePrecio));
          // Los precios que ya no usa nadie se descartan.
          const precios: Precios = Object.fromEntries(Object.entries(mezcla).filter(([clave]) => usadas.has(clave)));
          // Participaciones que ahora se pueden calcular (la misma lista si no cambia nada).
          return { precios, posiciones: fijarParticipaciones(estado.posiciones, precios, estado.moneda) };
        }),

      // ----- INICIO A TU GUSTO Y MODO PRIVADO -----
      // Cambia los bloques de Inicio que se ven y su orden.
      cambiarDisenoInicio: (inicio) => set({ inicio }),
      // Oculta o muestra las cifras ahora mismo.
      cambiarModoPrivado: (modoPrivado) => set({ modoPrivado }),
      // Elige si la app se abre con las cifras ocultas (y lo aplica ya si se activa).
      cambiarPrivadoAlAbrir: (privadoAlAbrir) => set((estado) => ({ privadoAlAbrir, modoPrivado: privadoAlAbrir || estado.modoPrivado })),

      // Sustituye todos los datos por un ejemplo realista para explorar la app (se mantienen la apariencia,
      // el idioma, el diseño de Inicio y el modo privado, que son ajustes de este dispositivo).
      cargarDatosEjemplo: () =>
        set((estado) => ({
          ...crearDatosEjemplo(new Date()), // Datos de ejemplo.
          precios: {}, // Los precios se vuelven a consultar.
          apariencia: estado.apariencia, // Misma apariencia.
          idioma: estado.idioma, // Mismo idioma.
          inicio: estado.inicio, // Mismo diseño de Inicio.
          privadoAlAbrir: estado.privadoAlAbrir, // Mismo modo privado al abrir.
          mesSeleccionado: mesActual(), // Mes actual.
          rango: null, // Sin rango.
        })),
      // Sustituye todos los datos por los de una copia de seguridad y vuelve al mes actual.
      restaurarDatos: (datos) => set({ ...datos, precios: {}, conflictos: [], mesSeleccionado: mesActual(), rango: null }),
      // Aplica lo que ha juntado el motor de sincronización (solo los datos que viajan entre dispositivos).
      aplicarSincronizados: (datos) => set({ ...datos }),
      // Vuelve a dejar la app vacía, como recién instalada (se mantienen la apariencia y el idioma elegidos).
      borrarTodo: () =>
        set((estado) => ({ ...DATOS_INICIALES, precios: {}, apariencia: estado.apariencia, idioma: estado.idioma, mesSeleccionado: mesActual(), rango: null })),
    }),
    {
      // Nombre con el que se guardan los datos en el dispositivo.
      name: NOMBRES.datos, // 'cuentas-claras-datos' en la app real (src/compartido/entorno.ts).
      // Guardamos en formato JSON en el almacenamiento del dispositivo (cifrado en la web).
      storage: createJSONStorage(() => crearAlmacenamientoDatos()),
      // Si los datos guardados no se pueden leer (por ejemplo, cifrado dañado), mostramos la pantalla de error
      // en lugar de abrir la app vacía (que podría acabar sustituyendo los datos).
      onRehydrateStorage: () => (estado, error) => {
        // Solo si hubo error.
        if (error) useSeguridad.getState().avisarError(t('No se han podido leer tus datos guardados.'));
        // Modo privado: si se eligió abrir la app con las cifras ocultas, las ocultamos ya.
        if (estado?.privadoAlAbrir) estado.cambiarModoPrivado(true);
      },
      // Versión del formato de los datos (sirve para adaptarlos cuando cambia).
      version: VERSION_DATOS,
      // Si los datos guardados son de una versión anterior, los adaptamos al formato actual.
      migrate: (guardados, version) => migrarDatos(guardados, version) as unknown as EstadoApp,
      // Elegimos qué se guarda: los datos y el ojo, no el mes seleccionado ni las acciones.
      partialize: (estado): DatosGuardados & Pick<EstadoApp, 'modoPrivado' | 'precios'> => ({
        cuentas: estado.cuentas, // Cuentas.
        movimientos: estado.movimientos, // Movimientos.
        recurrentes: estado.recurrentes, // Ingresos mensuales y gastos fijos.
        reparto: estado.reparto, // Reparto.
        baseReparto: estado.baseReparto, // Base del reparto.
        moneda: estado.moneda, // Moneda.
        apariencia: estado.apariencia, // Modo claro, oscuro o automático.
        idioma: estado.idioma, // Idioma.
        categoriasPropias: estado.categoriasPropias, // Categorías propias.
        objetivos: estado.objetivos, // Objetivos de ahorro.
        presupuestos: estado.presupuestos, // Presupuestos por categoría.
        suscripcionesIgnoradas: estado.suscripcionesIgnoradas, // Suscripciones descartadas.
        inicio: estado.inicio, // Diseño de Inicio.
        privadoAlAbrir: estado.privadoAlAbrir, // Modo privado al abrir.
        posiciones: estado.posiciones, // Inversiones.
        transferencias: estado.transferencias, // Transferencias entre cuentas.
        // Los precios se guardan solo en este dispositivo (ni copia de seguridad ni sincronización).
        precios: estado.precios, // Últimos precios de mercado.
        // El ojo es un ajuste de este dispositivo: se guarda, pero no está en DatosGuardados ni en DATOS_INICIALES
        // para que no vaya en la copia de seguridad y tocarlo no provoque una subida a Dropbox.
        modoPrivado: estado.modoPrivado, // ¿Cifras ocultas ahora?
        conflictos: estado.conflictos, // Conflictos por revisar.
      }),
    },
  ),
);

// Las categorías propias se "registran" en la lista de categorías al arrancar y cada vez que cambian,
// así cualquier pantalla las encuentra con buscarCategoria o categoriasDeTipo.
registrarCategoriasPropias(useAlmacen.getState().categoriasPropias);
// Los textos de la app salen desde el principio en el idioma guardado.
fijarIdioma(useAlmacen.getState().idioma);
// Avisos de cambios del almacén.
useAlmacen.subscribe((estado, anterior) => {
  // Si ha cambiado el idioma, los textos pasan a salir en el nuevo (antes de que se redibujen las pantallas).
  if (estado.idioma !== anterior.idioma) fijarIdioma(estado.idioma);
  // Si ha cambiado la lista de categorías propias, la registramos.
  if (estado.categoriasPropias !== anterior.categoriasPropias) registrarCategoriasPropias(estado.categoriasPropias);
  // Si han cambiado la apariencia o el idioma, guardamos su copia para la pantalla de bloqueo.
  if (estado.apariencia !== anterior.apariencia || estado.idioma !== anterior.idioma) {
    // Copia sin cifrar (no son datos sensibles).
    guardarPreferencias({ apariencia: estado.apariencia, idioma: estado.idioma });
  }
});

// Modo privado al abrir: cada vez que la app se bloquea, si se eligió, las cifras vuelven a ocultarse
// (así, al desbloquearla otra vez, se abre igual que la primera vez: con las cifras tapadas).
useSeguridad.subscribe((seguridad, anterior) => {
  // Solo al pasar de abierta a bloqueada.
  if (anterior.estado !== 'abierta' || seguridad.estado !== 'bloqueada') return;
  // Estado actual de los datos.
  const datos = useAlmacen.getState();
  // Si se eligió abrir en privado, ocultamos las cifras.
  if (datos.privadoAlAbrir) datos.cambiarModoPrivado(true);
});

// -----------------------------------------------------------------------------
// Hook que indica si ya se han cargado los datos guardados en el dispositivo
// -----------------------------------------------------------------------------
// Leer del almacenamiento tarda unos milisegundos; mientras tanto no mostramos
// las pantallas para que no aparezcan vacías un instante.
export function useDatosCargados(): boolean {
  // Devolvemos el valor de "¿datos cargados?" y React vuelve a dibujar cuando cambia.
  return useSyncExternalStore(
    // 1) Cómo suscribirse: zustand nos avisa al terminar de cargar (y devuelve cómo cancelar).
    (avisar) => useAlmacen.persist.onFinishHydration(avisar),
    // 2) Cómo leer el valor actual: true si ya se cargaron los datos.
    () => useAlmacen.persist.hasHydrated(),
  );
}

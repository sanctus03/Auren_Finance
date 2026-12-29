// =============================================================================
// SINCRONIZACIÓN · LA PRIMERA VEZ
// -----------------------------------------------------------------------------
// Un dispositivo que ya tiene datos se compara con lo que hay en la nube para
// unirlos sin duplicar: lo que es lo mismo adopta el id de la nube y lo demás
// se añade. Es una función pura y repetirla con su resultado no añade nada.
// =============================================================================

// Traducción.
import { t } from '@/compartido/idioma/traducir';
// Reglas de «la misma inversión», compartidas con la importación.
import { codigoDe, mismoCodigo, mismoNombreInforme } from '@/features/cartera/mismaInversion';
// Fusión sin base.
import { fusionar } from './fusion';
// Conversiones.
import { aDatos, aRegistros, claveDe, iguales, normalizar, type RegistroLocal } from './registros';
// Importes en céntimos.
import { centimos } from '@/features/cuentas/efectos';
// Tipos.
import type { Clave, Conflicto, Datos, DatosSincronizables, TipoRegistro } from './tipos';

// Recuento de la comparación.
export interface Recuento {
  nuevosAqui: number; // Solo en este dispositivo (se subirán).
  yaEstaban: number; // En los dos.
  soloNube: number; // Solo en la nube.
  conflictos: number; // Diferencias que habrá que revisar.
}

// Resultado de comparar.
export interface Comparacion {
  unidos: DatosSincronizables; // Datos unidos.
  resumen: { porTipo: Record<TipoRegistro, Recuento>; total: Recuento }; // Recuentos.
}

// Quién es quién en los conflictos.
export interface OpcionesComparar {
  dispositivo?: string; // Nombre de este dispositivo.
  fecha?: string; // Fecha de los conflictos.
}

// Texto sin mayúsculas, acentos ni espacios de más.
function plano(valor: unknown): string {
  // Normalizamos.
  return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// ¿Son la misma cuenta?
function mismaCuenta(a: Datos, b: Datos): boolean {
  // IBAN sin espacios.
  const iban = (d: Datos): string => plano(d.iban).replace(/ /g, '');
  // Con IBAN en las dos manda el IBAN.
  if (iban(a) && iban(b)) return iban(a) === iban(b);
  // Si no, tipo, nombre y banco.
  return a.tipo === b.tipo && plano(a.nombre) === plano(b.nombre) && plano(a.banco) === plano(b.banco);
}

// ¿Son la misma inversión? Siempre de la misma cuenta y, de la regla más segura a la menos:
// mismo ISIN o símbolo, mismo nombre en el informe y, si ninguna tiene código, mismo nombre.
const MISMA_POSICION: ((a: Datos, b: Datos) => boolean)[] = [
  (a, b) => a.cuentaId === b.cuentaId && mismoCodigo(a, b), // Código.
  (a, b) => a.cuentaId === b.cuentaId && mismoNombreInforme(a, b), // Nombre del informe.
  (a, b) => a.cuentaId === b.cuentaId && !codigoDe(a) && !codigoDe(b) && plano(a.nombre) === plano(b.nombre), // Nombre.
];

// Reglas de parecido por tipo, en pasadas (los que no salen aquí solo se emparejan por id).
const PARECIDOS: Partial<Record<TipoRegistro, ((a: Datos, b: Datos) => boolean) | ((a: Datos, b: Datos) => boolean)[]>> = {
  cuenta: mismaCuenta, // Cuentas.
  categoria: (a, b) => plano(a.nombre) === plano(b.nombre) && a.tipo === b.tipo, // Categorías.
  recurrente: (a, b) => plano(a.nombre) === plano(b.nombre) && a.tipo === b.tipo && centimos(a.importe as number) === centimos(b.importe as number) && a.diaDelMes === b.diaDelMes, // Fijos.
  posicion: MISMA_POSICION, // Inversiones.
  objetivo: (a, b) => plano(a.nombre) === plano(b.nombre) && centimos(a.meta as number) === centimos(b.meta as number), // Objetivos.
  movimiento: (a, b) => a.tipo === b.tipo && a.fecha === b.fecha && centimos(a.importe as number) === centimos(b.importe as number) && a.cuentaId === b.cuentaId && plano(a.nota) === plano(b.nota), // Movimientos.
  transferencia: (a, b) => a.fecha === b.fecha && centimos(a.importe as number) === centimos(b.importe as number) && a.desdeId === b.desdeId && a.hastaId === b.hastaId && plano(a.nota) === plano(b.nota), // Transferencias.
};

// Orden en el que se emparejan (primero lo que otros usan).
const TIPOS: TipoRegistro[] = ['cuenta', 'categoria', 'recurrente', 'movimiento', 'transferencia', 'objetivo', 'posicion', 'presupuesto', 'ignorada', 'ajuste', 'conflicto'];

// Compara los datos de aquí con los de la nube y los une.
export function compararConNube(locales: DatosSincronizables, nube: DatosSincronizables, opciones: OpcionesComparar = {}): Comparacion {
  // Fecha de referencia.
  const inicio = new Date(0);
  // Registros de cada lado.
  const aqui = [...aRegistros(locales, {}, inicio).values()];
  // Los de la nube.
  const alli = aRegistros(nube, {}, inicio);
  // Recuentos.
  const porTipo = Object.fromEntries(TIPOS.map((tipo) => [tipo, { nuevosAqui: 0, yaEstaban: 0, soloNube: 0, conflictos: 0 }])) as Record<TipoRegistro, Recuento>;
  // Cambios de id de cuentas, categorías y fijos.
  const ids = new Map<string, string>();
  // Id nuevo (o el mismo).
  const traducir = (tipo: TipoRegistro, id: unknown): string => ids.get(`${tipo}:${String(id)}`) ?? String(id);
  // Resultado, con la nube delante.
  const unidos = new Map<Clave, RegistroLocal>();
  // Orden consecutivo.
  let orden = 0;
  // Primero todo lo de la nube.
  for (const [clave, r] of alli) unidos.set(clave, { ...r, orden: orden++ });
  // Conflictos nuevos.
  const conflictos: Conflicto[] = [];

  // Reescribe las referencias de un registro de aquí.
  function reasignar(r: RegistroLocal): RegistroLocal {
    // Copia.
    const datos: Datos = { ...(r.datos as Datos) };
    // Cuenta.
    if (datos.cuentaId) datos.cuentaId = traducir('cuenta', datos.cuentaId);
    // Cuentas de una transferencia.
    for (const lado of ['desdeId', 'hastaId']) if (datos[lado]) datos[lado] = traducir('cuenta', datos[lado]);
    // Fijo.
    if (datos.recurrenteId) datos.recurrenteId = traducir('recurrente', datos.recurrenteId);
    // Categoría.
    if (datos.categoriaId) datos.categoriaId = traducir('categoria', datos.categoriaId);
    // Id actual.
    let id = r.id;
    // Presupuesto: su id es la categoría.
    if (r.tipo === 'presupuesto') id = String(datos.categoriaId);
    // Movimientos automáticos: id fijo.
    if (r.tipo === 'movimiento') {
      // Mes del movimiento.
      const mes = String(datos.fecha).slice(0, 7);
      // Intereses.
      if (datos.automatico === 'intereses' && datos.cuentaId) id = `intereses-${String(datos.cuentaId)}-${mes}`;
      // Cobro o pago de un fijo que ya usaba id fijo.
      else if (/^fijo-.*-\d{4}-\d{2}$/.test(id) && datos.recurrenteId) id = `fijo-${String(datos.recurrenteId)}-${id.slice(-7)}`;
      // Id dentro de los datos.
      datos.id = id;
    }
    // Registro reescrito.
    return { ...r, id, datos };
  }

  // Tipo a tipo.
  for (const tipo of TIPOS) {
    // Id con el que estaba cada registro antes de reescribirlo.
    const originales = new Map<RegistroLocal, string>();
    // Registros de aquí, ya con las referencias al día.
    const mios = aqui.filter((r) => r.tipo === tipo).map((r) => {
      // Reescrito.
      const nuevo = reasignar(r);
      // Recordamos su id.
      originales.set(nuevo, r.id);
      // Devolvemos.
      return nuevo;
    });
    // De la nube, sin emparejar todavía.
    const libres = new Map([...alli].filter(([, r]) => r.tipo === tipo));
    // Parejas encontradas.
    const parejas = new Map<RegistroLocal, RegistroLocal>();
    // Primero por id.
    for (const mio of mios) {
      // Mismo id en la nube.
      const otro = libres.get(claveDe(mio));
      // Si está, pareja.
      if (otro) parejas.set(mio, otro);
      // Y deja de estar libre.
      if (otro) libres.delete(claveDe(mio));
    }
    // Después por contenido, una pasada por regla y de uno en uno.
    for (const parecido of [PARECIDOS[tipo] ?? []].flat()) {
      // Los que quedan.
      for (const mio of mios) {
        // Ya emparejado.
        if (parejas.has(mio)) continue;
        // Primer parecido libre.
        const hallado = [...libres].find(([, r]) => parecido(mio.datos as Datos, r.datos as Datos));
        // Ninguno.
        if (!hallado) continue;
        // Pareja.
        parejas.set(mio, hallado[1]);
        // Ocupado.
        libres.delete(hallado[0]);
      }
    }
    // Recuento.
    const cuenta = porTipo[tipo];
    // Lo que queda libre solo está en la nube.
    cuenta.soloNube = libres.size;
    // Unimos.
    for (const mio of mios) {
      // Su pareja.
      const otro = parejas.get(mio);
      // Sin pareja: es nuevo.
      if (!otro) {
        // Se añade al final.
        unidos.set(claveDe(mio), { ...mio, orden: orden++ });
        // Recuento.
        cuenta.nuevosAqui++;
        // Siguiente.
        continue;
      }
      // Cambio de id.
      ids.set(`${tipo}:${originales.get(mio)}`, otro.id);
      // Recuento.
      cuenta.yaEstaban++;
      // Contenido local con el id de la nube.
      const local: Datos = { ...(mio.datos as Datos) };
      // El id (si el tipo lo lleva dentro).
      if (local.id !== undefined) local.id = otro.id;
      // Contenido de la nube.
      const remoto = otro.datos as Datos;
      // Diferencias solo de mayúsculas, acentos o espacios: se escribe como en la nube.
      for (const campo of ['nombre', 'banco', 'nota', 'iban']) {
        // Cómo comparar (el IBAN, además, sin espacios).
        const forma = (v: unknown): string => (campo === 'iban' ? plano(v).replace(/ /g, '') : plano(v));
        // Son lo mismo.
        if (typeof local[campo] === 'string' && typeof remoto[campo] === 'string' && forma(local[campo]) === forma(remoto[campo])) local[campo] = remoto[campo];
      }
      // Clave final.
      const clave = claveDe(otro);
      // Juntamos sin base.
      const { datos, choque } = fusionar({ tipo, base: undefined, local, remoto });
      // Queda en su sitio.
      unidos.set(clave, { ...(unidos.get(clave) as RegistroLocal), datos });
      // Sin conflicto (o entre conflictos): siguiente.
      if (!choque || tipo === 'conflicto') continue;
      // Id estable para no repetirlo.
      const id = `primera-${tipo}-${otro.id}`;
      // Recuento.
      cuenta.conflictos++;
      // Apuntamos.
      conflictos.push({ id, clase: choque.clase, tipo, registroId: otro.id, campos: choque.campos, aplicada: { dispositivo: t('La nube'), datos }, descartada: { dispositivo: opciones.dispositivo ?? t('Este dispositivo'), datos: local }, fecha: opciones.fecha ?? new Date().toISOString() });
    }
  }

  // Los ajustes no se cuentan como cosas nuevas o repetidas.
  porTipo.ajuste = { nuevosAqui: 0, yaEstaban: 0, soloNube: 0, conflictos: porTipo.ajuste.conflictos };
  // Datos unidos.
  const resultado = normalizar(aDatos(unidos, nube));
  // Añadimos los conflictos que no estuvieran.
  for (const c of conflictos) if (!resultado.conflictos.some((x) => x.id === c.id || (x.tipo === c.tipo && x.registroId === c.registroId && iguales(x.descartada.datos, c.descartada.datos)))) resultado.conflictos.push(c);
  // Total.
  const total: Recuento = { nuevosAqui: 0, yaEstaban: 0, soloNube: 0, conflictos: 0 };
  // Sumamos los tipos visibles.
  for (const tipo of TIPOS) if (tipo !== 'conflicto') for (const campo of Object.keys(total) as (keyof Recuento)[]) total[campo] += porTipo[tipo][campo];
  // Devolvemos.
  return { unidos: resultado, resumen: { porTipo, total } };
}

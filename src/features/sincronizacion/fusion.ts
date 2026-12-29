// =============================================================================
// SINCRONIZACIÓN · FUSIÓN DE TRES VÍAS
// -----------------------------------------------------------------------------
// Junta la versión de este dispositivo ("local") con la del servidor ("remoto")
// comparando las dos con lo último que se sabía ("base"). Aquí están todas las
// reglas del contrato (docs/sincronizacion.md). Es una función pura.
// =============================================================================

// Comparaciones de contenidos.
import { esAjusteInicial, iguales } from './registros';
// Importes en céntimos.
import { centimos } from '@/features/cuentas/efectos';
// Tipos.
import type { Conflicto, Datos, TipoRegistro } from './tipos';

// Lo que necesita la fusión.
export interface EntradaFusion {
  tipo: TipoRegistro; // Tipo del registro.
  base: Datos | null | undefined; // Último conocido (undefined = nunca se supo de él; null = borrado).
  local: Datos | null; // Lo de este dispositivo (null = no está).
  remoto: Datos | null; // Lo del servidor (null = borrado).
  enviado?: Datos | null; // Envío sin confirmar que quizá entró y luego otro cambió (ver motor.ts).
}

// Resultado de la fusión.
export interface ResultadoFusion {
  datos: Datos | null; // Lo que queda puesto (null = borrado).
  choque: null | { clase: Conflicto['clase']; campos: string[] }; // Conflicto, si lo hay.
}

// Junta los tres estados de un registro.
export function fusionar({ tipo, base, local, remoto, enviado }: EntradaFusion): ResultadoFusion {
  // ¿Hay un envío dudoso?
  const dudoso = enviado !== undefined;
  // Los dos lo tienen borrado: borrado.
  if (local === null && remoto === null) return sinChoque(null);
  // No está aquí.
  if (local === null) {
    // Nunca lo tuvimos (ni lo enviamos): es nuevo para nosotros.
    if (!base && !enviado) return sinChoque(remoto);
    // Lo hemos borrado y el servidor no lo ha tocado: se borra.
    if (!dudoso && iguales(remoto, base)) return sinChoque(null);
    // Borrado contra edición: gana el borrado y se avisa.
    return { datos: null, choque: { clase: 'borrado', campos: [] } };
  }
  // Borrado en el servidor.
  if (remoto === null) {
    // Lo hemos vuelto a crear sobre una lápida que ya conocíamos: se queda.
    if (base === null && !dudoso) return sinChoque(local);
    // No lo habíamos tocado: se borra sin preguntar.
    if (!dudoso && base !== undefined && iguales(local, base)) return sinChoque(null);
    // Edición (o creación) contra borrado: gana el borrado y se avisa.
    return { datos: null, choque: { clase: 'borrado', campos: [] } };
  }
  // Ajustes sin base: el valor de fábrica nunca compite con uno elegido.
  if (tipo === 'ajuste' && !base) {
    // Identificamos qué ajuste es por su forma.
    const id = 'valor' in remoto ? 'moneda' : 'reparto';
    // Aquí está como de fábrica: vale lo del servidor.
    if (esAjusteInicial(id, local)) return sinChoque(remoto);
    // En el servidor está como de fábrica: vale lo de aquí.
    if (esAjusteInicial(id, remoto)) return sinChoque(local);
  }
  // Las aportaciones de un objetivo se suman aunque las dos sean iguales.
  const sumable = tipo === 'objetivo' && !!base && !iguales(local.ahorrado, base.ahorrado) && !iguales(remoto.ahorrado, base.ahorrado);
  // Iguales: nada que decidir.
  if (!sumable && iguales(local, remoto)) return sinChoque(remoto);
  // Solo ha cambiado un lado (si no hay dudas).
  if (!dudoso && base) {
    // Aquí no se ha tocado: lo del servidor.
    if (iguales(local, base)) return sinChoque(remoto);
    // En el servidor no se ha tocado: lo de aquí.
    if (iguales(remoto, base)) return sinChoque(local);
  }
  // Campo a campo.
  const anterior: Datos = base ?? {};
  // Resultado, partiendo del servidor.
  const datos: Datos = { ...remoto };
  // Campos que chocan.
  const campos: string[] = [];
  // Campos ya decididos por una regla especial.
  const hechos = new Set<string>();
  // Pone un campo (o lo quita).
  const poner = (campo: string, valor: unknown): void => {
    // Sin valor: fuera.
    if (valor === undefined) delete datos[campo];
    // Con valor: dentro.
    else datos[campo] = valor;
  };
  // ¿Ha cambiado este campo en ese lado?
  const cambiado = (lado: Datos, campo: string): boolean => !iguales(lado[campo], anterior[campo]);
  // Parejas de campos que viajan juntas: gana el lado con la "guía" mayor.
  const juntos = (guia: string, otro: string): void => {
    // Ya decididos.
    hechos.add(guia).add(otro);
    // ¿Cambió la pareja aquí?
    const aqui = cambiado(local, guia) || cambiado(local, otro);
    // ¿Y en el servidor?
    const alli = cambiado(remoto, guia) || cambiado(remoto, otro);
    // Lado ganador: el único que cambió o el de la guía mayor (a igualdad, el servidor).
    const gana = aqui && (!alli || String(local[guia] ?? '') > String(remoto[guia] ?? '')) ? local : remoto;
    // Ponemos los dos.
    poner(guia, gana[guia]);
    // El segundo.
    poner(otro, gana[otro]);
  };
  // Intereses de la cuenta.
  if (tipo === 'cuenta') juntos('interesesHasta', 'restoIntereses');
  // Movimiento de intereses automáticos.
  if (tipo === 'movimiento' && (local.automatico === 'intereses' || remoto.automatico === 'intereses')) {
    // Fecha e importe juntos.
    juntos('fecha', 'importe');
    // La nota la escribe la app en el idioma de cada dispositivo: sin base, no es un conflicto.
    if (!base) hechos.add('nota');
  }
  // Inversiones.
  if (tipo === 'posicion') {
    // El valor y su fecha viajan juntos: gana el de fecha más nueva.
    juntos('fechaReferencia', 'valorReferencia');
    // Participaciones que no se sabían y que los dos han calculado: quedan las del servidor, sin preguntar.
    if ((anterior.participaciones ?? null) === null && typeof local.participaciones === 'number' && typeof remoto.participaciones === 'number') {
      // Ya decididas (el servidor es el punto de partida, con su marca «estimadas»).
      hechos.add('participaciones').add('estimadas');
    }
  }
  // Recorremos todos los campos.
  for (const campo of new Set([...Object.keys(local), ...Object.keys(remoto), ...Object.keys(anterior)])) {
    // Decididos ya.
    if (hechos.has(campo)) continue;
    // Valores.
    const l = local[campo];
    // Valor del servidor.
    const r = remoto[campo];
    // Valor anterior.
    let b = anterior[campo];
    // ¿Enviamos un cambio de este campo que quizá entró?
    if (enviado && !iguales(enviado[campo], b)) {
      // El servidor tiene lo que enviamos: esa es la base real de este campo.
      if (iguales(r, enviado[campo])) b = r;
      // No se puede saber: si no coinciden, se avisa.
      else if (!iguales(l, r)) {
        // Conflicto (queda lo del servidor).
        campos.push(campo);
        // Siguiente campo.
        continue;
      }
    }
    // Aportaciones a un objetivo: se suman.
    if (tipo === 'objetivo' && campo === 'ahorrado' && typeof l === 'number' && typeof r === 'number' && typeof b === 'number' && !iguales(l, b) && !iguales(r, b)) {
      // Suma en céntimos, sin bajar de cero.
      poner(campo, Math.max(0, centimos(r) + centimos(l) - centimos(b)) / 100);
      // Siguiente.
      continue;
    }
    // Iguales, o aquí no ha cambiado: queda el del servidor.
    if (iguales(l, r) || iguales(l, b)) continue;
    // En el servidor no ha cambiado: el de aquí.
    if (iguales(r, b)) {
      // Lo ponemos.
      poner(campo, l);
      // Siguiente.
      continue;
    }
    // Han cambiado los dos. Fechas y hitos: el mayor.
    if ((tipo === 'cuenta' && campo === 'extractoHasta') || (tipo === 'objetivo' && campo === 'hito')) {
      // Si el de aquí es mayor, se queda.
      if (r === undefined || r === null || (l !== undefined && l !== null && (l as string | number) > (r as string | number))) poner(campo, l);
      // Siguiente.
      continue;
    }
    // Fotos de tickets: lo añadido menos lo quitado por cada lado.
    if (tipo === 'movimiento' && campo === 'tickets') {
      // Lista segura.
      const lista = (valor: unknown): string[] => (Array.isArray(valor) ? (valor as string[]) : []);
      // Quitados por alguno de los dos.
      const quitados = new Set(lista(b).filter((f) => !lista(l).includes(f) || !lista(r).includes(f)));
      // Unión sin los quitados.
      const union = [...new Set([...lista(r), ...lista(l)])].filter((f) => !quitados.has(f));
      // Sin fotos: sin campo.
      poner(campo, union.length ? union : undefined);
      // Siguiente.
      continue;
    }
    // Sin base, un campo que solo tiene un lado no molesta.
    if (b === undefined && (l === undefined || r === undefined)) {
      // Ponemos el que exista.
      poner(campo, r ?? l);
      // Siguiente.
      continue;
    }
    // Conflicto de verdad: queda lo del servidor.
    campos.push(campo);
  }
  // Transferencias: si cada lado eligió una cuenta y queda de una a ella misma, mandan las dos del servidor.
  if (tipo === 'transferencia' && datos.desdeId && datos.desdeId === datos.hastaId) {
    // Los dos campos del servidor.
    for (const campo of ['desdeId', 'hastaId']) {
      // Lo ponemos.
      poner(campo, remoto[campo]);
      // Y se avisa.
      if (!campos.includes(campo)) campos.push(campo);
    }
  }
  // Devolvemos el resultado.
  return { datos, choque: campos.length ? { clase: 'edicion', campos } : null };
}

// Resultado sin conflicto.
function sinChoque(datos: Datos | null): ResultadoFusion {
  // Solo el contenido.
  return { datos, choque: null };
}

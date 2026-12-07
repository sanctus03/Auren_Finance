// =============================================================================
// ASISTENTE · CALCULADORAS
// -----------------------------------------------------------------------------
// Cálculos con los números que escribes en la pregunta:
//   "¿Cuánto IRPF pago si gano 10.000 €?"
//   "Interés compuesto de 5.000 € al 6 % durante 20 años con 100 € al mes"
//   "¿Cuánto ahorro al mes para tener 3.000 € en 12 meses?"
//   "¿Cuánto es el 21 % de 80?"
//   "¿En cuántos años se duplica mi dinero al 6 %?"
// Se entienden números como 10000, 10.000, 10.000,50, 2,5, 2.5, 10k o 3 mil.
// =============================================================================

// Formato de importes.
import { formatearMoneda, numeroATexto, porcentajeATexto } from '@/compartido/formato';
// Cálculo del IRPF del ahorro.
import { calcularIrpfAhorro } from '@/features/impuestos/irpf';
// Estimación del IRPF de un sueldo.
import { calcularIrpfSueldo, COTIZACION_TRABAJADOR } from '@/features/impuestos/irpfSueldo';

// Qué acompaña a un número en la frase.
type Unidad = 'porcentaje' | 'anios' | 'meses' | 'al-mes' | 'euros' | null;

// Un número encontrado en la pregunta.
export interface Cantidad {
  valor: number; // El número.
  unidad: Unidad; // Lo que lo acompaña (o null si va solo).
}

// Pasa a minúsculas y quita tildes, pero deja signos y números (para leer cantidades).
function simplificar(texto: string): string {
  // Minúsculas y sin tildes.
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Convierte el texto de un número ("10.000,50", "2,5", "1,500") en número.
export function leerNumero(texto: string): number {
  // Posición del último punto y de la última coma.
  const punto = texto.lastIndexOf('.');
  // Posición de la última coma.
  const coma = texto.lastIndexOf(',');
  // Con punto y coma: el que va último separa los decimales.
  if (punto >= 0 && coma >= 0) {
    // Separador decimal.
    const decimal = punto > coma ? '.' : ',';
    // Separador de miles.
    const miles = decimal === '.' ? ',' : '.';
    // Quitamos los miles y cambiamos el decimal por punto.
    return Number(texto.split(miles).join('').replace(decimal, '.'));
  }
  // Solo uno de los dos separadores (o ninguno).
  const separador = punto >= 0 ? '.' : coma >= 0 ? ',' : null;
  // Sin separador: número entero.
  if (!separador) return Number(texto);
  // Trozos separados.
  const trozos = texto.split(separador);
  // Varios separadores, o uno seguido de exactamente 3 cifras: son miles ("10.000", "1,500").
  if (trozos.length > 2 || trozos[1].length === 3) return Number(trozos.join(''));
  // Si no, es el separador decimal ("2,5", "2.75").
  return Number(trozos.join('.'));
}

// Busca los números de un texto y lo que los acompaña.
export function extraerCantidades(texto: string): Cantidad[] {
  // Texto simplificado.
  const limpio = simplificar(texto);
  // Patrón: un número (con puntos o comas) y, opcionalmente, "k", "mil" o "millones".
  const patron = /(\d+(?:[.,]\d+)*)\s*(k\b|mil\b|millones\b|millon\b)?/g;
  // Resultado.
  const cantidades: Cantidad[] = [];
  // Recorremos cada número encontrado.
  for (const encontrado of limpio.matchAll(patron)) {
    // Valor del número.
    let valor = leerNumero(encontrado[1]);
    // Si no es un número válido, siguiente.
    if (!Number.isFinite(valor)) continue;
    // Multiplicadores: "10k" o "10 mil" → 10.000; "1 millón" → 1.000.000.
    if (encontrado[2] === 'k' || encontrado[2] === 'mil') valor *= 1000;
    // Millones.
    if (encontrado[2]?.startsWith('millon')) valor *= 1000000;
    // Lo que viene justo después del número (hasta 24 caracteres).
    const despues = limpio.slice((encontrado.index ?? 0) + encontrado[0].length, (encontrado.index ?? 0) + encontrado[0].length + 24).trim();
    // Lo que va justo antes (para "al 5" o "el 21").
    const antes = limpio.slice(Math.max(0, (encontrado.index ?? 0) - 6), encontrado.index ?? 0);
    // Unidad según lo que acompaña al número.
    let unidad: Unidad = null;
    // Porcentaje: "5 %", "5%", "5 por ciento".
    if (/^(%|por ?cien)/.test(despues)) unidad = 'porcentaje';
    // Cantidad al mes: "200 € al mes", "200 euros mensuales", "200/mes", "200 cada mes".
    else if (/^(€|euros?\b|eur\b)?\s*(al mes|mensual|cada mes|\/mes|por mes|x mes)/.test(despues)) unidad = 'al-mes';
    // Años: "10 años", "10 anos", "10 ano".
    else if (/^(anos?|años?|ano)\b/.test(despues)) unidad = 'anios';
    // Meses: "12 meses", "1 mes".
    else if (/^mes(es)?\b/.test(despues)) unidad = 'meses';
    // Euros: "200 €", "200 euros".
    else if (/^(€|euros?\b|eur\b|\$|dolares?\b)/.test(despues) || /€\s*$/.test(antes)) unidad = 'euros';
    // Guardamos la cantidad.
    cantidades.push({ valor, unidad });
  }
  // Devolvemos todas.
  return cantidades;
}

// Formatea un importe en la moneda del usuario.
type Dinero = (importe: number) => string;

// IRPF del ahorro de la ganancia escrita. Siempre en euros (es un impuesto español).
export function calcularIrpf(texto: string): string {
  // Números de la pregunta que no son porcentajes ni plazos.
  const importes = extraerCantidades(texto).filter((c) => c.unidad === 'euros' || c.unidad === null);
  // Sin importe: explicamos cómo preguntarlo.
  if (importes.length === 0) {
    // Respuesta con ejemplo.
    return 'Dime cuánto has ganado y te calculo el IRPF del ahorro. Por ejemplo: «¿Cuánto IRPF pago si gano 10.000 €?». Los tramos son 19 % hasta 6.000 €, 21 % hasta 50.000 €, 23 % hasta 200.000 €, 27 % hasta 300.000 € y 30 % por encima.';
  }
  // La ganancia es el mayor importe escrito.
  const ganancia = Math.max(...importes.map((c) => c.valor));
  // Cálculo tramo a tramo.
  const resultado = calcularIrpfAhorro(ganancia);
  // Formato en euros.
  const euros = (importe: number) => formatearMoneda(importe, 'EUR');
  // Una línea por tramo usado.
  const lineas = resultado.tramos.map((t) => `• ${euros(t.base)} al ${porcentajeATexto(t.tramo.tipo)} = ${euros(t.cuota)}`);
  // Respuesta completa.
  return [
    `Con una ganancia de **${euros(resultado.ganancia)}** en la base del ahorro:`, // Ganancia.
    ...lineas, // Tramos.
    `IRPF total: **${euros(resultado.total)}** (un ${porcentajeATexto(resultado.tipoMedio)} de media). Te quedarían **${euros(resultado.neto)}**.`, // Total.
    'Si ya te retuvieron un 19 % (intereses, dividendos), en la renta solo pagarías la diferencia. Es una estimación: confírmalo en la Agencia Tributaria.', // Aviso.
    'Si lo que quieres saber es el IRPF de tu sueldo, pregúntame «¿cuánto IRPF pago con un sueldo de 30.000 €?».', // Pista.
  ].join('\n');
}

// IRPF aproximado de un sueldo bruto escrito en la pregunta ("30.000 € brutos", "2.000 € al mes en 14 pagas").
export function calcularIrpfSueldoTexto(texto: string): string {
  // Texto simplificado.
  const limpio = simplificar(texto);
  // Número de pagas, si se dice ("14 pagas").
  const pagasEscritas = /(\d+)\s*pagas/.exec(limpio);
  // Pagas al año (12 si no se dice).
  const pagas = pagasEscritas ? Number(pagasEscritas[1]) : 12;
  // Importes de la pregunta (sin el número de pagas ni porcentajes o plazos).
  const importes = extraerCantidades(texto).filter((c) => (c.unidad === 'euros' || c.unidad === null || c.unidad === 'al-mes') && !(pagasEscritas && c.valor === pagas && c.unidad === null));
  // El sueldo es el mayor importe.
  const sueldo = importes.length > 0 ? importes.reduce((mayor, c) => (c.valor > mayor.valor ? c : mayor)) : null;
  // Sin sueldo (o muy pequeño): explicamos cómo preguntarlo.
  if (!sueldo || sueldo.valor < 100) {
    // Respuesta con ejemplo.
    return 'Dime tu sueldo **bruto** (el que pone tu contrato o nómina, antes de impuestos) y te calculo el IRPF aproximado. Por ejemplo: «¿cuánto IRPF pago con 30.000 € brutos al año?» o «2.000 € brutos al mes en 14 pagas».';
  }
  // ¿Es mensual? Si lo dice, o si es un importe pequeño sin decir "al año".
  const mensual = sueldo.unidad === 'al-mes' || /\b(al mes|mensual|mensuales|cada mes)\b/.test(limpio) || (sueldo.valor <= 10000 && !/\b(al ano|anual|anuales|al year)\b/.test(limpio));
  // Bruto anual.
  const brutoAnual = mensual ? sueldo.valor * pagas : sueldo.valor;
  // Estimación.
  const r = calcularIrpfSueldo(brutoAnual);
  // Formato en euros.
  const euros = (importe: number) => formatearMoneda(importe, 'EUR');
  // ¿Dijo que era neto? Avisamos de que el cálculo es sobre el bruto.
  const avisoNeto = /\b(neto|netos|limpio)\b/.test(limpio) && !/\b(bruto|brutos)\b/.test(limpio);
  // Líneas de la respuesta.
  return [
    `Con un sueldo **bruto de ${euros(r.bruto)} al año**${mensual ? ` (${euros(sueldo.valor)} × ${pagas} pagas)` : ''}:`, // Sueldo.
    `• Seguridad Social (${porcentajeATexto(COTIZACION_TRABAJADOR)}): ${euros(r.seguridadSocial)}`, // Cotizaciones.
    `• Gastos deducibles fijos: ${euros(r.otrosGastos)}`, // Otros gastos.
    ...(r.reduccion > 0 ? [`• Reducción por rentas del trabajo bajas: ${euros(r.reduccion)}`] : []), // Reducción.
    `• Base liquidable: ${euros(r.baseLiquidable)}`, // Base.
    `• IRPF estimado: **${euros(r.irpf)}** al año → un **${porcentajeATexto(r.tipoMedio)}** de tu bruto (tipo medio).`, // IRPF.
    `• Tipo marginal: **${porcentajeATexto(r.tipoMarginal)}** (lo que pagas por cada euro más).`, // Marginal.
    `Te quedarían unos **${euros(r.neto)} netos al año**: ${euros(r.neto / 12)} al mes en 12 pagas o ${euros(r.neto / 14)} en 14.`, // Neto.
    ...(avisoNeto ? ['Ojo: he calculado como si esa cifra fuera el **bruto**. Si es lo que cobras en limpio, tu bruto es más alto.'] : []), // Aviso de neto.
    'Es una estimación con las reglas de la renta 2025, para una persona sin hijos ni otras rentas y con la escala autonómica igual a la estatal (cada comunidad cambia algo). La retención de tu nómina puede ser distinta; la cuenta final se hace en la renta.', // Aviso.
  ].join('\n');
}

// Valor final con interés compuesto: capital inicial y aportación mensual a una rentabilidad anual.
export function valorFuturo(capital: number, aportacion: number, tasa: number, anios: number): number {
  // Rentabilidad mensual equivalente a la anual.
  const rm = Math.pow(1 + tasa / 100, 1 / 12) - 1;
  // Número de meses.
  const n = Math.round(anios * 12);
  // Lo que vale el capital inicial al final.
  const finalCapital = capital * Math.pow(1 + rm, n);
  // Lo que valen las aportaciones al final (si la rentabilidad es 0, solo se suman).
  const finalAportaciones = rm === 0 ? aportacion * n : aportacion * ((Math.pow(1 + rm, n) - 1) / rm);
  // Total.
  return finalCapital + finalAportaciones;
}

// Interés compuesto: capital inicial, aportación mensual, rentabilidad y años.
export function calcularInteres(texto: string, dinero: Dinero): string {
  // Números de la pregunta.
  const cantidades = extraerCantidades(texto);
  // Rentabilidad anual (%).
  let tasa = cantidades.find((c) => c.unidad === 'porcentaje')?.valor ?? null;
  // Plazo en años (también si lo dan en meses).
  let anios = cantidades.find((c) => c.unidad === 'anios')?.valor ?? null;
  // Plazo en meses, si lo dan así.
  const meses = cantidades.find((c) => c.unidad === 'meses')?.valor;
  // Si no hay años pero sí meses, los pasamos a años.
  if (anios === null && meses !== undefined) anios = meses / 12;
  // Aportación mensual.
  const aportacion = cantidades.find((c) => c.unidad === 'al-mes')?.valor ?? 0;
  // Números sueltos o en euros (candidatos a capital inicial).
  const sueltos = cantidades.filter((c) => c.unidad === 'euros' || c.unidad === null).map((c) => c.valor);
  // Capital inicial: el mayor importe suelto.
  let capital = sueltos.length > 0 ? Math.max(...sueltos) : 0;
  // Si falta la rentabilidad o el plazo, probamos con los números sueltos que quedan.
  const restantes = sueltos.filter((v, i) => i !== sueltos.indexOf(capital));
  // Rentabilidad: un número suelto pequeño (hasta 30).
  if (tasa === null) {
    // Buscamos uno.
    const candidata = restantes.find((v) => v > 0 && v <= 30);
    // Si hay, lo usamos y lo quitamos de los restantes.
    if (candidata !== undefined) {
      // Rentabilidad.
      tasa = candidata;
      // Fuera de la lista.
      restantes.splice(restantes.indexOf(candidata), 1);
    }
  }
  // Años: un número suelto entero de 1 a 70.
  if (anios === null) anios = restantes.find((v) => Number.isInteger(v) && v >= 1 && v <= 70) ?? null;
  // Si solo hay aportación mensual y ningún capital, el capital es 0.
  if (sueltos.length === 0) capital = 0;
  // Con rentabilidad y dinero pero sin plazo: enseñamos 1, 5, 10 y 20 años.
  if (tasa !== null && anios === null && (capital > 0 || aportacion > 0)) {
    // Respuesta por plazos.
    return [
      `Con ${[capital > 0 ? dinero(capital) : null, aportacion > 0 ? `${dinero(aportacion)} al mes` : null].filter(Boolean).join(' y ')} al ${porcentajeATexto(tasa)} anual tendrías:`, // Título.
      ...[1, 5, 10, 20].map((plazo) => `• En ${plazo} ${plazo === 1 ? 'año' : 'años'}: ${dinero(valorFuturo(capital, aportacion, tasa, plazo))}`), // Plazos.
      'Es antes de impuestos y sin descontar la inflación. Si es una inversión, la rentabilidad no está garantizada.', // Aviso.
    ].join('\n');
  }
  // Sin rentabilidad, plazo o dinero: explicamos cómo preguntarlo.
  if (tasa === null || anios === null || anios <= 0 || (capital <= 0 && aportacion <= 0)) {
    // Respuesta con ejemplo.
    return 'Dime cuánto dinero, a qué rentabilidad anual y durante cuántos años (y, si quieres, cuánto añades al mes). Por ejemplo: «interés compuesto de 10.000 € al 6 % durante 20 años con 200 € al mes».';
  }
  // Número de meses.
  const n = Math.round(anios * 12);
  // Total final.
  const total = valorFuturo(capital, aportacion, tasa, anios);
  // Dinero puesto de tu bolsillo.
  const puesto = capital + aportacion * n;
  // Ganancia.
  const ganancia = total - puesto;
  // Texto del plazo.
  const plazo = Number.isInteger(anios) ? `${anios} ${anios === 1 ? 'año' : 'años'}` : `${n} meses`;
  // Descripción de lo que se invierte.
  const partes = [capital > 0 ? dinero(capital) : null, aportacion > 0 ? `${dinero(aportacion)} al mes` : null].filter(Boolean).join(' y ');
  // Respuesta completa.
  return [
    `Con ${partes} al ${porcentajeATexto(tasa)} anual durante ${plazo}, tendrías unos **${dinero(total)}**.`, // Resultado.
    `• Pondrías tú: ${dinero(puesto)}`, // Aportado.
    `• Ganancia por el interés compuesto: **${dinero(ganancia)}**`, // Ganancia.
    'Es antes de impuestos y sin descontar la inflación. Si es una inversión, la rentabilidad no está garantizada.', // Aviso.
  ].join('\n');
}

// Cuánto ahorrar al mes para llegar a una cifra en un plazo.
export function calcularObjetivo(texto: string, dinero: Dinero): string {
  // Números de la pregunta.
  const cantidades = extraerCantidades(texto);
  // Meses del plazo (o años × 12).
  const meses = cantidades.find((c) => c.unidad === 'meses')?.valor ?? (cantidades.find((c) => c.unidad === 'anios')?.valor ?? 0) * 12;
  // Objetivo: el mayor importe en euros o suelto.
  const importes = cantidades.filter((c) => c.unidad === 'euros' || c.unidad === null).map((c) => c.valor);
  // Objetivo.
  const objetivo = importes.length > 0 ? Math.max(...importes) : 0;
  // Sin objetivo o sin plazo: explicamos cómo preguntarlo.
  if (objetivo <= 0 || meses <= 0) {
    // Respuesta con ejemplo.
    return 'Dime cuánto quieres reunir y en cuánto tiempo. Por ejemplo: «¿Cuánto tengo que ahorrar al mes para tener 3.000 € en 12 meses?».';
  }
  // Ahorro mensual necesario.
  const alMes = objetivo / meses;
  // Texto del plazo.
  const plazo = meses % 12 === 0 && meses >= 12 ? `${meses / 12} ${meses === 12 ? 'año' : 'años'}` : `${numeroATexto(meses, 1)} ${meses === 1 ? 'mes' : 'meses'}`;
  // Respuesta completa.
  return [
    `Para reunir **${dinero(objetivo)}** en ${plazo} necesitas apartar unos **${dinero(alMes)} al mes** (${dinero(alMes / 4.345)} a la semana).`, // Resultado.
    'Si ya tienes algo ahorrado, réstalo del objetivo. Puedes crear una sección propia en tu reparto (Ajustes → Tu dinero → Plantillas del reparto → Personalizada) para ir apartándolo.', // Consejo.
  ].join('\n');
}

// Porcentajes: "el 21 % de 80" o "¿qué porcentaje es 30 de 120?".
export function calcularPorcentaje(texto: string): string {
  // Números de la pregunta.
  const cantidades = extraerCantidades(texto);
  // Porcentaje escrito.
  const pct = cantidades.find((c) => c.unidad === 'porcentaje');
  // Los demás números.
  const otros = cantidades.filter((c) => c !== pct).map((c) => c.valor);
  // Caso "el X % de Y".
  if (pct && otros.length > 0) {
    // Base sobre la que se calcula.
    const base = otros[0];
    // Resultado.
    const resultado = (base * pct.valor) / 100;
    // Respuesta.
    return `El ${porcentajeATexto(pct.valor)} de ${numeroATexto(base, 2)} es **${numeroATexto(resultado, 2)}**. Sumado daría ${numeroATexto(base + resultado, 2)} y restado ${numeroATexto(base - resultado, 2)}.`;
  }
  // Caso "¿qué porcentaje es A de B?".
  if (!pct && otros.length >= 2 && otros[1] !== 0) {
    // Proporción.
    const resultado = (otros[0] / otros[1]) * 100;
    // Respuesta.
    return `${numeroATexto(otros[0], 2)} es el **${porcentajeATexto(resultado)}** de ${numeroATexto(otros[1], 2)}.`;
  }
  // Sin datos suficientes.
  return 'Dime el porcentaje y la cantidad. Por ejemplo: «¿cuánto es el 21 % de 80?» o «¿qué porcentaje es 30 de 120?».';
}

// Regla del 72: años para duplicar el dinero a una rentabilidad dada. Null si no hay número.
export function calcularDuplicar(texto: string): string | null {
  // Rentabilidad escrita (con % o el primer número suelto).
  const cantidades = extraerCantidades(texto);
  // Porcentaje o número suelto razonable.
  const tasa = cantidades.find((c) => c.unidad === 'porcentaje')?.valor ?? cantidades.find((c) => c.unidad === null && c.valor > 0 && c.valor <= 50)?.valor;
  // Sin rentabilidad, la respuesta fija explica la regla.
  if (!tasa || tasa <= 0) return null;
  // Años con la regla del 72.
  const regla = 72 / tasa;
  // Años exactos con interés compuesto.
  const exacto = Math.log(2) / Math.log(1 + tasa / 100);
  // Respuesta.
  return `Al ${porcentajeATexto(tasa)} anual, tu dinero se duplica en unos **${numeroATexto(exacto, 1)} años** (la regla del 72 da ${numeroATexto(regla, 1)}). Con interés compuesto, cada duplicación tarda lo mismo: en el doble de años tendrías el cuádruple.`;
}


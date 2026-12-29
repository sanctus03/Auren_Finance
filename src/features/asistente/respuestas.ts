// =============================================================================
// ASISTENTE · RESPUESTAS CON TUS DATOS
// -----------------------------------------------------------------------------
// Responde a "¿cuánto puedo gastar hoy?", "¿en qué gasto más?", "¿cuánto tengo
// invertido?"... calculándolo en el momento con los datos guardados en el móvil
// y con los MISMOS cálculos que usan las pantallas (así las cifras cuadran).
// Nada sale del dispositivo.
// =============================================================================

// Fechas.
import { diasDelMes, diaDeFecha, sumarMeses } from '@/compartido/fechas';
// Porcentajes con coma decimal.
import { porcentajeATexto } from '@/compartido/formato';
// Cálculos de cuentas.
import { saldoTotal, saldoPorTipo } from '@/features/cuentas/calculos';
// Intereses de las cuentas remuneradas.
import { esRemunerada, interesesDelMes } from '@/features/cuentas/intereses';
// Tipos de cuenta (nombre de cada tipo).
import { infoTipoCuenta, type Cuenta } from '@/features/cuentas/tipos';
// Resumen de las inversiones.
import { resumirInversiones } from '@/features/inversion/calculos';
// Movimientos del mes y sumas.
import { movimientosDelMes, movimientosSueltos, sumarImportes } from '@/features/movimientos/calculos';
// Nombre de cada categoría.
import { buscarCategoria } from '@/features/movimientos/categorias';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Si un ingreso o gasto fijo ya se marcó este mes.
import { planDelMes } from '@/features/plan-mensual/calculos';
// Tipo Recurrente.
import type { Recurrente } from '@/features/plan-mensual/tipos';
// Nombre de las secciones del reparto.
import { nombreSeccion, type BaseReparto, type Reparto } from '@/features/reparto/tipos';
// Cálculo del mes (capacidad de gasto).
import { calcularResumenMes, DIAS_MINIMOS_PROYECCION, mediaGastoVariable, type ResumenMes } from '@/features/resumen/capacidad';
// Calculadoras con los números de la pregunta.
import { calcularDuplicar, calcularInteres, calcularIrpf, calcularIrpfSueldoTexto, calcularObjetivo, calcularPorcentaje } from './calculadoras';
// Tipos del asistente.
import type { IdCalculo } from './tipos';

// Datos que necesita el asistente para responder sobre tus números.
export interface DatosAsistente {
  cuentas: Cuenta[]; // Cuentas.
  movimientos: Movimiento[]; // Gastos e ingresos.
  recurrentes: Recurrente[]; // Ingresos mensuales y gastos fijos.
  reparto: Reparto; // Reparto de gasto, ahorro e inversión.
  baseReparto: BaseReparto; // Base del reparto.
  hoy: string; // Fecha de hoy ('AAAA-MM-DD').
  dinero: (importe: number) => string; // Formato de importes en la moneda elegida.
}

// Nombres de los meses en español (las respuestas del asistente van en español).
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Nombres de los días de la semana en español (0 = domingo).
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// Nombre de un mes 'AAAA-MM' en una frase ("diciembre").
function nombreDelMes(mes: string): string {
  // Número del mes (1 a 12).
  const numero = Number(mes.slice(5, 7));
  // Nombre.
  return MESES[numero - 1] ?? mes;
}

// Fecha 'AAAA-MM-DD' en corto ("3 de diciembre").
function fechaEnFrase(fecha: string): string {
  // Día y mes.
  return `${Number(fecha.slice(8, 10))} de ${nombreDelMes(fecha.slice(0, 7))}`;
}

// Porcentaje de una proporción (0,25 → "25 %"), escrito por el módulo de formato.
function pct(proporcion: number): string {
  // Sin decimales si es grande, con uno si es pequeño.
  return porcentajeATexto(proporcion * 100, proporcion < 0.1 ? 1 : 0);
}

// Resumen del mes actual con el mismo cálculo que las pantallas.
function resumenActual(datos: DatosAsistente): ResumenMes {
  // Mes de hoy.
  const mes = datos.hoy.slice(0, 7);
  // Cálculo completo.
  return calcularResumenMes(datos, mes, datos.hoy);
}

// Texto para cuando aún no hay ingresos configurados.
const SIN_INGRESOS = 'Aún no sé cuánto ingresas, así que no puedo calcularlo. Añade tu sueldo en **Plan → Añadir ingreso mensual** (o apunta un ingreso extra en Movimientos) y te lo digo al momento.';

// Texto para cuando aún no hay cuentas.
const SIN_CUENTAS = 'Todavía no tienes cuentas. Añade la primera en **Inicio → Añadir mi primera cuenta** con su saldo actual (o prueba con los datos de ejemplo de Ajustes).';

// Frase del estado del mes.
function fraseEstado(r: ResumenMes, dinero: (n: number) => string): string {
  // Según el estado.
  switch (r.estado) {
    // Vas bien.
    case 'bien':
      // Mensaje positivo.
      return `**Vas bien**: llevas ${dinero(r.gastosVariables)} de ${dinero(r.capacidadGastoVariable)} (${pct(r.proporcionConsumida)}).`;
    // Vas justo.
    case 'justo':
      // Aviso.
      return `**Vas justo**: ya llevas ${dinero(r.gastosVariables)} de ${dinero(r.capacidadGastoVariable)} (${pct(r.proporcionConsumida)}). Conviene frenar un poco.`;
    // Te has pasado.
    case 'excedido':
      // Aviso fuerte.
      return r.fijosSuperanPresupuesto
        ? `**Ojo**: tus gastos fijos (${dinero(r.gastosFijos)}) superan la parte de gasto de tu reparto (${dinero(r.objetivoGasto)}), así que no queda nada para el día a día.`
        : `**Te has pasado** en ${dinero(-r.disponible)} de lo previsto para el día a día (${dinero(r.capacidadGastoVariable)}).`;
    // Sin ingresos.
    default:
      // Sin datos.
      return SIN_INGRESOS;
  }
}

// Cuánto puedes gastar este mes y hoy.
function capacidad(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Sin ingresos no se puede calcular.
  if (r.estado === 'sin-ingresos') return SIN_INGRESOS;
  // Formato de importes.
  const { dinero } = datos;
  // Líneas de la respuesta.
  const lineas: string[] = [];
  // Lo que queda.
  if (r.disponible > 0) lineas.push(`Este mes te quedan **${dinero(r.disponible)}** para el día a día (de ${dinero(r.capacidadGastoVariable)}).`);
  // Si no queda nada.
  else lineas.push(fraseEstado(r, dinero));
  // Por día.
  if (r.disponiblePorDia !== null && r.disponible > 0) lineas.push(`Son unos **${dinero(r.disponiblePorDia)} al día** durante los ${r.diasRestantes} ${r.diasRestantes === 1 ? 'día que queda' : 'días que quedan'}, contando hoy.`);
  // Estado, si no se dijo ya.
  if (r.disponible > 0 && r.estado !== 'bien') lineas.push(fraseEstado(r, dinero));
  // Aviso de proyección.
  if (r.proyeccionGastoVariable !== null && r.proyeccionGastoVariable > r.capacidadGastoVariable && r.disponible > 0) {
    // A este ritmo te pasarás.
    lineas.push(`A tu ritmo actual acabarías el mes gastando unos ${dinero(r.proyeccionGastoVariable)}.`);
  }
  // Respuesta.
  return lineas.join('\n');
}

// Cómo vas este mes.
function estadoMes(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Sin ingresos.
  if (r.estado === 'sin-ingresos') return SIN_INGRESOS;
  // Estado y lo que queda.
  const lineas = [fraseEstado(r, datos.dinero)];
  // Lo que queda (si queda).
  if (r.disponible > 0) lineas.push(`Te quedan ${datos.dinero(r.disponible)} para el día a día${r.disponiblePorDia !== null ? ` (unos ${datos.dinero(r.disponiblePorDia)} al día)` : ''}.`);
  // Balance del mes.
  lineas.push(`En lo que va de mes: ${datos.dinero(r.ingresosTotales)} de ingresos y ${datos.dinero(r.gastosTotales)} de gastos (contando los fijos previstos).`);
  // Respuesta.
  return lineas.join('\n');
}

// Si llegarás a fin de mes.
function finDeMes(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Sin ingresos.
  if (r.estado === 'sin-ingresos') return SIN_INGRESOS;
  // Sin proyección (antes del día 7).
  if (r.proyeccionGastoVariable === null) {
    // Aún es pronto.
    return `Aún es pronto para estimarlo (lo calculo a partir del día 7). De momento llevas ${datos.dinero(r.gastosVariables)} de ${datos.dinero(r.capacidadGastoVariable)} para el día a día.`;
  }
  // Diferencia entre lo que gastarías y lo que tienes.
  const diferencia = r.capacidadGastoVariable - r.proyeccionGastoVariable;
  // Si llegas.
  if (diferencia >= 0) {
    // Mensaje positivo.
    return `**Sí, a este ritmo llegas**: acabarías el mes gastando unos ${datos.dinero(r.proyeccionGastoVariable)} en el día a día, y tienes ${datos.dinero(r.capacidadGastoVariable)}. Te sobrarían unos ${datos.dinero(diferencia)}.`;
  }
  // Si no llegas.
  return `**A este ritmo te pasarías** unos ${datos.dinero(-diferencia)}: acabarías gastando ${datos.dinero(r.proyeccionGastoVariable)} y tienes ${datos.dinero(r.capacidadGastoVariable)}.${r.disponiblePorDia !== null && r.disponible > 0 ? ` Para llegar justo, intenta no pasar de ${datos.dinero(r.disponiblePorDia)} al día.` : ''}`;
}

// Dinero total entre todas las cuentas.
function dineroTotal(datos: DatosAsistente): string {
  // Sin cuentas.
  if (datos.cuentas.length === 0) return SIN_CUENTAS;
  // Total.
  const total = saldoTotal(datos.cuentas);
  // Por tipo de cuenta, de más a menos.
  const porTipo = saldoPorTipo(datos.cuentas).filter((t) => t.total !== 0).sort((a, b) => b.total - a.total);
  // Cuentas en negativo.
  const negativas = datos.cuentas.filter((c) => c.saldo < 0);
  // Líneas.
  const lineas = [`Tienes **${datos.dinero(total)}** entre tus ${datos.cuentas.length} ${datos.cuentas.length === 1 ? 'cuenta' : 'cuentas'}:`];
  // Una línea por tipo.
  for (const t of porTipo) lineas.push(`• ${infoTipoCuenta(t.tipo).etiqueta}: ${datos.dinero(t.total)}`);
  // Aviso de cuentas en negativo.
  if (negativas.length > 0) lineas.push(`Ojo: ${negativas.map((c) => c.nombre).join(', ')} ${negativas.length === 1 ? 'está' : 'están'} en negativo.`);
  // Respuesta.
  return lineas.join('\n');
}

// Lista de cuentas de más a menos dinero.
function cuentasLista(datos: DatosAsistente): string {
  // Sin cuentas.
  if (datos.cuentas.length === 0) return SIN_CUENTAS;
  // Ordenadas de más a menos.
  const ordenadas = [...datos.cuentas].sort((a, b) => b.saldo - a.saldo);
  // Total.
  const total = saldoTotal(datos.cuentas);
  // Líneas.
  const lineas = [`Tus cuentas, de más a menos dinero (total ${datos.dinero(total)}):`];
  // Una línea por cuenta (como mucho 8).
  for (const c of ordenadas.slice(0, 8)) lineas.push(`• **${c.nombre}**${c.banco ? ` (${c.banco})` : ''}: ${datos.dinero(c.saldo)}${total > 0 && c.saldo > 0 ? ` · ${pct(c.saldo / total)}` : ''}`);
  // Si hay más.
  if (ordenadas.length > 8) lineas.push(`…y ${ordenadas.length - 8} más.`);
  // Respuesta.
  return lineas.join('\n');
}

// Gasto del mes.
function gastoMes(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Nombre del mes.
  const mes = nombreDelMes(r.mes);
  // Sin nada.
  if (r.gastosTotales === 0) return `En ${mes} aún no hay gastos apuntados. Apunta cada gasto en **Movimientos** con el botón +.`;
  // Respuesta.
  return [
    `En ${mes} llevas **${datos.dinero(r.gastosTotales)}** de gastos:`, // Total.
    `• Gastos fijos: ${datos.dinero(r.gastosFijos)} (los no pagados cuentan con su importe previsto)`, // Fijos.
    `• Día a día: ${datos.dinero(r.gastosVariables)}`, // Variables.
    r.estado !== 'sin-ingresos' ? `Para el día a día tenías ${datos.dinero(r.capacidadGastoVariable)}: te ${r.disponible >= 0 ? `quedan ${datos.dinero(r.disponible)}` : `has pasado en ${datos.dinero(-r.disponible)}`}.` : '', // Capacidad.
  ].filter(Boolean).join('\n');
}

// Ingresos del mes.
function ingresosMes(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Sin ingresos.
  if (r.ingresosTotales === 0) return SIN_INGRESOS;
  // Respuesta.
  return [
    `En ${nombreDelMes(r.mes)} tus ingresos son **${datos.dinero(r.ingresosTotales)}**:`, // Total.
    `• Ingresos mensuales: ${datos.dinero(r.ingresosMensuales)} (los no cobrados cuentan con su importe previsto)`, // Mensuales.
    `• Ingresos extra: ${datos.dinero(r.ingresosExtra)}`, // Extra.
  ].join('\n');
}

// Balance del mes.
function balanceMes(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Sin ingresos.
  if (r.estado === 'sin-ingresos') return SIN_INGRESOS;
  // Objetivo de ahorro + inversión.
  const objetivo = r.objetivoAhorro + r.objetivoInversion;
  // Frase del balance.
  const frase = r.balance >= 0 ? `te sobran **${datos.dinero(r.balance)}**` : `te faltan **${datos.dinero(-r.balance)}**`;
  // Respuesta.
  return [
    `Con lo apuntado hasta hoy, en ${nombreDelMes(r.mes)} ${frase} (${datos.dinero(r.ingresosTotales)} de ingresos menos ${datos.dinero(r.gastosTotales)} de gastos).`, // Balance.
    objetivo > 0 ? `Tu reparto dice que deberías ahorrar e invertir ${datos.dinero(objetivo)} este mes${r.balance >= objetivo ? ': de momento lo cumples.' : '.'}` : '', // Objetivo.
  ].filter(Boolean).join('\n');
}

// En qué gastas más.
function categoriaTop(datos: DatosAsistente): string {
  // Resumen del mes actual.
  const r = resumenActual(datos);
  // Desglose del mes actual (solo gastos del día a día).
  let desglose = r.gastosPorCategoria;
  // Nombre del periodo.
  let periodo = `en ${nombreDelMes(r.mes)}`;
  // Si este mes aún no hay gastos, miramos el mes pasado.
  if (desglose.length === 0) {
    // Mes anterior.
    const anterior = sumarMeses(r.mes, -1);
    // Resumen del mes anterior.
    desglose = calcularResumenMes(datos, anterior, datos.hoy).gastosPorCategoria;
    // Nombre.
    periodo = `el mes pasado (${nombreDelMes(anterior)})`;
  }
  // Sin gastos en ninguno.
  if (desglose.length === 0) return 'Aún no hay gastos del día a día apuntados. Apunta tus gastos en **Movimientos** y te diré en qué se te va más el dinero.';
  // Las tres primeras.
  const top = [...desglose].sort((a, b) => b.total - a.total).slice(0, 3);
  // Líneas.
  const lineas = [`Tus mayores gastos del día a día ${periodo}:`];
  // Una por categoría.
  top.forEach((c, i) => lineas.push(`${i + 1}. **${buscarCategoria(c.categoriaId).nombre}**: ${datos.dinero(c.total)} (${pct(c.proporcion)})`));
  // Consejo.
  lineas.push('Si quieres recortar, empieza por la primera: es donde un pequeño cambio se nota más. El gráfico completo está en **Resumen → ¿En qué se va tu dinero?**.');
  // Respuesta.
  return lineas.join('\n');
}

// Gastos fijos y cuáles quedan por pagar.
function gastosFijos(datos: DatosAsistente): string {
  // Plan del mes actual (el mismo cálculo que la pantalla Plan).
  const plan = planDelMes(datos.recurrentes, datos.movimientos, datos.hoy.slice(0, 7));
  // Gastos fijos (ordenados por día del mes).
  const fijos = plan.fijos.map((f) => f.recurrente);
  // Sin fijos.
  if (fijos.length === 0) return 'No tienes gastos fijos configurados. Añádelos en **Plan → Añadir gasto fijo** (alquiler, luz, internet, suscripciones...).';
  // Total al mes (lo previsto de cada fijo).
  const total = fijos.reduce((suma, f) => suma + f.importe, 0);
  // Pendientes de pagar este mes (los que aún no están marcados como pagados).
  const pendientes = plan.fijos.filter((f) => !f.marcado).map((f) => f.recurrente);
  // Líneas.
  const lineas = [`Tienes ${fijos.length} ${fijos.length === 1 ? 'gasto fijo' : 'gastos fijos'} por **${datos.dinero(total)} al mes**.`];
  // Pendientes.
  if (pendientes.length === 0) lineas.push('Este mes ya están todos pagados. ✓');
  // Lista de pendientes.
  else {
    // Título.
    lineas.push(`Por pagar este mes (${datos.dinero(plan.faltaPagar)}):`); // Lo mismo que «faltan» en la pantalla Plan.
    // Una línea por pendiente (como mucho 8).
    for (const f of pendientes.slice(0, 8)) lineas.push(`• ${f.nombre}: ${datos.dinero(f.importe)} · día ${f.diaDelMes}`);
  }
  // Respuesta.
  return lineas.join('\n');
}

// Ingresos mensuales.
function ingresosFijos(datos: DatosAsistente): string {
  // Ingresos mensuales del mes actual con su estado (el mismo cálculo que la pantalla Plan).
  const ingresos = planDelMes(datos.recurrentes, datos.movimientos, datos.hoy.slice(0, 7)).ingresos;
  // Sin ingresos.
  if (ingresos.length === 0) return SIN_INGRESOS;
  // Líneas (con lo previsto de cada ingreso).
  const lineas = [`Tus ingresos mensuales suman **${datos.dinero(ingresos.reduce((s, f) => s + f.recurrente.importe, 0))}**:`];
  // Una por ingreso, diciendo si ya está cobrado este mes.
  for (const { recurrente: r, marcado } of ingresos) lineas.push(`• ${r.nombre}: ${datos.dinero(r.importe)} · día ${r.diaDelMes}${marcado ? ' · cobrado ✓' : ' · pendiente'}`);
  // Respuesta.
  return lineas.join('\n');
}

// Inversiones.
function inversiones(datos: DatosAsistente): string {
  // Resumen de inversiones.
  const r = resumirInversiones(datos.cuentas);
  // Sin cuentas de inversión.
  if (r.cuentas.length === 0) return 'No tienes cuentas de tipo **Inversión**. Crea una y añade tu cartera (o pon su valor como saldo); con la rentabilidad esperada verás además cuánto podría crecer.'; // Explica cómo empezar.
  // Líneas.
  const lineas = [`Tienes **${datos.dinero(r.total)}** invertidos en ${r.cuentas.length} ${r.cuentas.length === 1 ? 'cuenta' : 'cuentas'}.`];
  // Ganancia esperada.
  if (r.rentabilidadMedia !== null) lineas.push(`Con la rentabilidad que pusiste (media del ${porcentajeATexto(r.rentabilidadMedia)}), esperarías ganar unos **${datos.dinero(r.gananciaAnual)} en un año** (no está garantizado).`);
  // Sin rentabilidad.
  else lineas.push('Añade la rentabilidad anual esperada en cada cuenta (Editar cuenta) para estimar lo que ganarás.');
  // Aportaciones.
  if (r.aportacionMensual > 0) lineas.push(`Aportas ${datos.dinero(r.aportacionMensual)} al mes.`);
  // Respuesta.
  return lineas.join('\n');
}

// Intereses del mes.
function intereses(datos: DatosAsistente): string {
  // Cuentas remuneradas.
  const remuneradas = datos.cuentas.filter(esRemunerada);
  // Sin remuneradas.
  if (remuneradas.length === 0) return 'No tienes cuentas remuneradas. Si alguna cuenta te da intereses, ábrela → **Editar cuenta** → activa **Cuenta remunerada** y pon su TAE.';
  // Intereses del mes.
  const mes = datos.hoy.slice(0, 7);
  // Total del mes.
  const total = interesesDelMes(datos.movimientos, mes);
  // Estimación anual: saldo × TAE.
  const anual = remuneradas.reduce((s, c) => s + (c.saldo * (c.tae ?? 0)) / 100, 0);
  // Respuesta.
  return [
    `En ${nombreDelMes(mes)} tus cuentas remuneradas llevan **${datos.dinero(total)}** de intereses.`, // Del mes.
    `Con los saldos y TAE de hoy, ganarían unos ${datos.dinero(anual)} al año (unos ${datos.dinero(anual / 12)} al mes) antes de impuestos.`, // Estimación.
    ...remuneradas.map((c) => `• ${c.nombre}: ${porcentajeATexto(c.tae ?? 0)} TAE sobre ${datos.dinero(c.saldo)}`), // Cuentas.
  ].join('\n');
}

// Últimos movimientos.
function ultimosMovimientos(datos: DatosAsistente): string {
  // Movimientos hasta hoy, del más reciente al más antiguo.
  const ultimos = datos.movimientos.filter((m) => m.fecha <= datos.hoy).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)).slice(0, 5);
  // Sin movimientos.
  if (ultimos.length === 0) return 'Aún no hay movimientos apuntados. Apunta tu primer gasto en **Movimientos** con el botón +.';
  // Gastado hoy.
  const hoy = sumarImportes(datos.movimientos.filter((m) => m.fecha === datos.hoy && m.tipo === 'gasto'));
  // Líneas.
  const lineas = [hoy > 0 ? `Hoy llevas **${datos.dinero(hoy)}** gastados. Tus últimos movimientos:` : 'Hoy no has apuntado gastos. Tus últimos movimientos:'];
  // Uno por línea.
  for (const m of ultimos) lineas.push(`• ${fechaEnFrase(m.fecha)} · ${buscarCategoria(m.categoriaId).nombre}${m.nota ? ` (${m.nota})` : ''}: ${m.tipo === 'gasto' ? '−' : '+'}${datos.dinero(m.importe)}`);
  // Respuesta.
  return lineas.join('\n');
}

// Este mes frente al anterior.
function compararMes(datos: DatosAsistente): string {
  // Mes actual y anterior.
  const mes = datos.hoy.slice(0, 7);
  // Mes anterior.
  const anterior = sumarMeses(mes, -1);
  // Gasto del día a día de este mes.
  const esteMes = sumarImportes(movimientosSueltos(movimientosDelMes(datos.movimientos, mes), 'gasto'));
  // Gasto del día a día del mes anterior.
  const mesPasado = sumarImportes(movimientosSueltos(movimientosDelMes(datos.movimientos, anterior), 'gasto'));
  // Media de los 3 meses anteriores.
  const media = mediaGastoVariable(datos.movimientos, mes, 3);
  // Sin datos del mes pasado.
  if (mesPasado === 0 && media === null) return `En ${nombreDelMes(mes)} llevas ${datos.dinero(esteMes)} de gastos del día a día. Aún no hay meses anteriores con los que comparar.`;
  // Día de hoy y días del mes.
  const dia = diaDeFecha(datos.hoy);
  // Días del mes actual.
  const total = diasDelMes(mes);
  // Lo que llevarías a este ritmo a fin de mes.
  const ritmo = dia > 0 ? (esteMes / dia) * total : esteMes;
  // Líneas.
  const lineas = [
    `Gasto del día a día (sin fijos):`, // Título.
    `• ${nombreDelMes(anterior)}: ${datos.dinero(mesPasado)}`, // Mes pasado.
    `• ${nombreDelMes(mes)}, hasta hoy (día ${dia} de ${total}): ${datos.dinero(esteMes)}`, // Este mes.
  ];
  // Media.
  if (media !== null) lineas.push(`• Media de los últimos meses: ${datos.dinero(media)}`);
  // Conclusión con el ritmo (solo cuando ya ha pasado una semana: antes no es fiable).
  if (mesPasado > 0 && dia >= DIAS_MINIMOS_PROYECCION) lineas.push(ritmo > mesPasado ? `A este ritmo acabarías el mes en unos ${datos.dinero(ritmo)}: **más que el mes pasado**.` : `A este ritmo acabarías el mes en unos ${datos.dinero(ritmo)}: **menos que el mes pasado**. ¡Bien!`);
  // Respuesta.
  return lineas.join('\n');
}

// Reparto actual.
function repartoActual(datos: DatosAsistente): string {
  // Secciones con porcentaje.
  const secciones = datos.reparto.filter((s) => s.porcentaje > 0);
  // Resumen del mes (para los euros).
  const r = resumenActual(datos);
  // Líneas.
  const lineas = [`Tu reparto (${datos.baseReparto === 'ingresos' ? 'sobre todos tus ingresos' : 'sobre lo que queda tras los gastos fijos'}):`];
  // Una línea por sección.
  for (const s of secciones) {
    // Euros de esa sección este mes.
    const importe = r.objetivosPorSeccion.find((o) => o.id === s.id)?.importe;
    // Línea.
    lineas.push(`• ${nombreSeccion(s)}: ${porcentajeATexto(s.porcentaje)}${importe !== undefined && r.estado !== 'sin-ingresos' ? ` → ${datos.dinero(importe)} este mes` : ''}`);
  }
  // Consejo.
  lineas.push('Lo cambias en **Ajustes → Tu dinero → Plantillas del reparto**.');
  // Respuesta.
  return lineas.join('\n');
}

// Objetivo de ahorro e inversión del mes.
function objetivoAhorro(datos: DatosAsistente): string {
  // Resumen del mes.
  const r = resumenActual(datos);
  // Sin ingresos.
  if (r.estado === 'sin-ingresos') return SIN_INGRESOS;
  // Respuesta.
  return [
    `Según tu reparto, este mes deberías apartar **${datos.dinero(r.objetivoAhorro)}** para ahorro y **${datos.dinero(r.objetivoInversion)}** para inversión (en total ${datos.dinero(r.objetivoAhorro + r.objetivoInversion)}).`, // Objetivo.
    'Lo más eficaz es apartarlo nada más cobrar, con una transferencia automática a tu cuenta de ahorro o inversión.', // Consejo.
  ].join('\n');
}

// Resumen de todo.
function resumenGeneral(datos: DatosAsistente): string {
  // Partes del resumen.
  const partes: string[] = [];
  // Dinero total.
  if (datos.cuentas.length > 0) partes.push(`💰 Tienes **${datos.dinero(saldoTotal(datos.cuentas))}** entre ${datos.cuentas.length} ${datos.cuentas.length === 1 ? 'cuenta' : 'cuentas'}.`);
  // Resumen del mes.
  const r = resumenActual(datos);
  // Capacidad.
  if (r.estado !== 'sin-ingresos') partes.push(`📅 ${fraseEstado(r, datos.dinero)}${r.disponible > 0 ? ` Te quedan ${datos.dinero(r.disponible)} para el día a día.` : ''}`);
  // Categoría principal.
  if (r.gastosPorCategoria.length > 0) {
    // La mayor.
    const mayor = [...r.gastosPorCategoria].sort((a, b) => b.total - a.total)[0];
    // Línea.
    partes.push(`🛒 Donde más gastas este mes: ${buscarCategoria(mayor.categoriaId).nombre} (${datos.dinero(mayor.total)}).`);
  }
  // Inversiones.
  const inv = resumirInversiones(datos.cuentas);
  // Línea de inversión.
  if (inv.total > 0) partes.push(`📈 Invertido: ${datos.dinero(inv.total)}.`);
  // Gastos fijos pendientes de pagar este mes (del Plan del mes actual).
  const pendientes = planDelMes(datos.recurrentes, datos.movimientos, datos.hoy.slice(0, 7)).fijos.filter((f) => !f.marcado);
  // Línea.
  if (pendientes.length > 0) partes.push(`🧾 Te quedan ${pendientes.length} ${pendientes.length === 1 ? 'gasto fijo' : 'gastos fijos'} por pagar este mes.`);
  // Sin nada.
  if (partes.length === 0) return 'Aún no tengo datos tuyos. Empieza añadiendo una cuenta en **Inicio** y tu sueldo en **Plan**, y te haré el resumen.';
  // Respuesta.
  return partes.join('\n');
}

// Fecha de hoy y días que quedan del mes.
function fechaHoy(datos: DatosAsistente): string {
  // Día del mes.
  const dia = diaDeFecha(datos.hoy);
  // Días del mes.
  const total = diasDelMes(datos.hoy.slice(0, 7));
  // Día de la semana.
  const semana = DIAS_SEMANA[new Date(`${datos.hoy}T12:00:00`).getDay()];
  // Días que quedan (sin contar hoy).
  const quedan = total - dia;
  // Respuesta.
  return `Hoy es ${semana}, ${fechaEnFrase(datos.hoy)} de ${datos.hoy.slice(0, 4)}. ${quedan === 0 ? 'Es el último día del mes.' : `Quedan ${quedan} ${quedan === 1 ? 'día' : 'días'} para que acabe el mes.`}`;
}

// Calcula la respuesta de una entrada con cálculo. Devuelve null si debe usarse el texto fijo.
export function calcularRespuesta(calculo: IdCalculo, pregunta: string, datos: DatosAsistente): string | null {
  // Según el cálculo pedido.
  switch (calculo) {
    // Tus datos.
    case 'capacidad': return capacidad(datos); // Cuánto puedes gastar.
    case 'dinero-total': return dineroTotal(datos); // Dinero total.
    case 'gasto-mes': return gastoMes(datos); // Gasto del mes.
    case 'ingresos-mes': return ingresosMes(datos); // Ingresos del mes.
    case 'balance-mes': return balanceMes(datos); // Balance.
    case 'categoria-top': return categoriaTop(datos); // En qué gastas más.
    case 'estado-mes': return estadoMes(datos); // Cómo vas.
    case 'fin-de-mes': return finDeMes(datos); // Llegarás a fin de mes.
    case 'gastos-fijos': return gastosFijos(datos); // Gastos fijos.
    case 'ingresos-fijos': return ingresosFijos(datos); // Ingresos mensuales.
    case 'cuentas-lista': return cuentasLista(datos); // Cuentas.
    case 'inversiones': return inversiones(datos); // Inversiones.
    case 'intereses': return intereses(datos); // Intereses.
    case 'ultimos-movimientos': return ultimosMovimientos(datos); // Últimos movimientos.
    case 'comparar-mes': return compararMes(datos); // Comparar meses.
    case 'reparto-actual': return repartoActual(datos); // Reparto.
    case 'objetivo-ahorro': return objetivoAhorro(datos); // Objetivo de ahorro.
    case 'resumen-general': return resumenGeneral(datos); // Resumen.
    case 'fecha-hoy': return fechaHoy(datos); // Fecha.
    // Calculadoras.
    case 'calc-irpf': return calcularIrpf(pregunta); // IRPF.
    case 'calc-irpf-sueldo': return calcularIrpfSueldoTexto(pregunta); // IRPF de un sueldo.
    case 'calc-interes': return calcularInteres(pregunta, datos.dinero); // Interés compuesto.
    case 'calc-objetivo': return calcularObjetivo(pregunta, datos.dinero); // Objetivo.
    case 'calc-porcentaje': return calcularPorcentaje(pregunta); // Porcentaje.
    case 'calc-72': return calcularDuplicar(pregunta); // Regla del 72 (null sin número).
    // Cualquier otro: texto fijo.
    default: return null;
  }
}

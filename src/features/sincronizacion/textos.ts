// =============================================================================
// TEXTOS DE LA SINCRONIZACIÓN
// -----------------------------------------------------------------------------
// Funciones sin estado que convierten lo que sabe el motor en palabras
// normales: el nombre del dispositivo, el estado ("Sincronizado", "3
// pendientes"...), el motivo de un error y cada conflicto (qué era y qué puso
// cada dispositivo, con importes, fechas y nombres de cuenta y categoría).
// =============================================================================

// Tipo de los iconos.
import type { NombreIcono } from '@/compartido/componentes/Icono';
// Fechas cortas ('1 dic 2026').
import { fechaCorta } from '@/compartido/fechas';
// Importes con su moneda y números.
import { formatearMoneda, numeroATexto, type CodigoMoneda } from '@/compartido/formato';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Nombre de una inversión en pantalla.
import { nombreVisible } from '@/features/cartera/importacion';
// Tipo de inversión (su nombre en pantalla).
import { infoTipoPosicion, type TipoPosicion } from '@/features/cartera/tipos';
// Tipo de cuenta (su nombre en pantalla).
import { infoTipoCuenta, type Cuenta, type TipoCuenta } from '@/features/cuentas/tipos';
// Categorías (de la app y propias).
import { buscarCategoria } from '@/features/movimientos/categorias';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Cuánto cambia el saldo de cada cuenta.
import { centimos, efectosPorCuenta } from '@/features/cuentas/efectos';
// Tipo de las transferencias.
import type { Transferencia } from '@/features/transferencias/tipos';
// Cómo se tapa un importe en modo privado.
import { CIFRA_OCULTA, ocultarImporte } from '@/features/privacidad/privacidad';

// Tipos de la sincronización.
import type { Conflicto, Datos, EstadoVisible, MotivoError, TipoRegistro } from './tipos';

// -----------------------------------------------------------------------------
// Nombre del dispositivo
// -----------------------------------------------------------------------------
// Saca del "userAgent" del navegador un nombre que se entienda: "iPhone", "Windows · Chrome"...
// "toques" es navigator.maxTouchPoints: un iPad se presenta como un Mac, pero con pantalla táctil.
export function nombreDispositivo(agente: string, toques = 0): string {
  // iPhone.
  if (/iPhone/.test(agente)) return 'iPhone';
  // iPad (antiguo o "disfrazado" de Mac).
  if (/iPad/.test(agente) || (/Macintosh/.test(agente) && toques > 1)) return 'iPad';
  // Android: móvil o tableta.
  if (/Android/.test(agente)) return /Mobile/.test(agente) ? 'Android' : 'Android (tableta)';
  // Sistema del ordenador.
  const sistema = /Windows/.test(agente) ? 'Windows' : /Macintosh|Mac OS/.test(agente) ? 'Mac' : /CrOS/.test(agente) ? 'ChromeOS' : /Linux/.test(agente) ? 'Linux' : null;
  // Navegador (el orden importa: Edge y Opera también dicen "Chrome").
  const navegador = /Edg\//.test(agente) ? 'Edge' : /OPR\//.test(agente) ? 'Opera' : /Firefox\//.test(agente) ? 'Firefox' : /Chrome\//.test(agente) ? 'Chrome' : /Safari\//.test(agente) ? 'Safari' : null;
  // Juntamos lo que se sepa.
  return [sistema, navegador].filter(Boolean).join(' · ') || 'Dispositivo';
}

// -----------------------------------------------------------------------------
// Estado
// -----------------------------------------------------------------------------
// Cómo se enseña el estado: icono, texto corto (cabecera), frase (Ajustes) y tono de color.
export interface EstadoEnPalabras {
  icono: NombreIcono; // Icono.
  corto: string; // Para la cabecera.
  largo: string; // Para el detalle.
  tono: 'bien' | 'neutro' | 'aviso' | 'mal'; // Color.
}

// Explicación de cada motivo de error.
export function explicarMotivo(motivo: MotivoError): string {
  // Textos por motivo.
  const textos: Record<MotivoError, string> = {
    servidor: t('El servidor ha respondido con un error. Se volverá a intentar solo.'), // Servidor.
    sesion: t('La sesión ha caducado. Cierra sesión y vuelve a entrar.'), // Sesión.
    'nube-reiniciada': t('La nube tiene menos cambios que este dispositivo. No se ha subido nada para no perder datos.'), // Nube vacía o restaurada.
    'dato-ilegible': t('Hay un dato en la nube que no se puede descifrar o ha sido modificado. No se ha aplicado.'), // Cifrado.
    'version-nueva': t('Otro dispositivo usa una versión más nueva de la app. Actualiza esta recargando la página.'), // Versión.
    almacenamiento: t('No se ha podido guardar en este dispositivo. Comprueba que queda espacio libre.'), // Disco.
    'sin-espacio': t('La nube está llena. Tus datos siguen guardados en este dispositivo.'), // Tope de espacio.
  };
  // El que toca.
  return textos[motivo];
}

// «1 cambio pendiente» o «N cambios pendientes».
export function textoPendientes(pendientes: number): string {
  // Singular o plural.
  return pendientes === 1 ? t('1 cambio pendiente') : t('{0} cambios pendientes', pendientes);
}

// Nombre de cada tipo en singular y en plural (en el orden en que se cuentan).
const NOMBRES_TIPO: [TipoRegistro, () => string, () => string][] = [
  ['cuenta', () => t('1 cuenta'), () => t('{0} cuentas')], // Cuentas.
  ['movimiento', () => t('1 movimiento'), () => t('{0} movimientos')], // Movimientos.
  ['recurrente', () => t('1 fijo'), () => t('{0} fijos')], // Ingresos mensuales y gastos fijos.
  ['transferencia', () => t('1 transferencia'), () => t('{0} transferencias')], // Transferencias entre cuentas.
  ['objetivo', () => t('1 objetivo'), () => t('{0} objetivos')], // Objetivos.
  ['posicion', () => t('1 inversión'), () => t('{0} inversiones')], // Inversiones de las carteras.
  ['categoria', () => t('1 categoría'), () => t('{0} categorías')], // Categorías propias.
  ['presupuesto', () => t('1 presupuesto'), () => t('{0} presupuestos')], // Presupuestos.
  ['ignorada', () => t('1 suscripción descartada'), () => t('{0} suscripciones descartadas')], // Descartadas.
  ['ajuste', () => t('1 ajuste'), () => t('{0} ajustes')], // Reparto y moneda.
];

// «4 cuentas, 16 movimientos, 7 fijos» (o «N elementos» si no se sabe de qué tipo son).
export function resumenBorrado(total: number, porTipo: EstadoVisible['borradosPorTipo']): string {
  // Una parte por cada tipo con algo, con su singular o plural.
  const partes = NOMBRES_TIPO.flatMap(([tipo, uno, varios]) => {
    // Cuántos hay de este tipo.
    const n = porTipo?.[tipo] ?? 0;
    // Sin ninguno no se nombra.
    return n === 0 ? [] : [n === 1 ? uno() : varios().replace('{0}', String(n))];
  });
  // Juntas, separadas por comas.
  return partes.length > 0 ? partes.join(', ') : t('{0} elementos', total);
}

// Pasa el estado del motor (y el número de conflictos) a palabras.
export function describirEstado(estado: EstadoVisible, conflictos: number): EstadoEnPalabras {
  // Lo primero, los errores.
  if (estado.fase === 'error') {
    return { icono: 'alert-circle-outline', corto: t('Error'), largo: explicarMotivo(estado.motivo ?? 'servidor'), tono: 'mal' };
  }
  // Después, lo que espera una decisión: el borrado masivo...
  if (estado.fase === 'confirmar-borrado') {
    return { icono: 'trash-outline', corto: t('Borrado en pausa'), largo: t('Se van a borrar: {0}. Decide qué hacer.', resumenBorrado(estado.borrados, estado.borradosPorTipo)), tono: 'aviso' };
  }
  // ...y los conflictos.
  if (conflictos > 0) {
    return { icono: 'git-compare-outline', corto: t('{0} por revisar', conflictos), largo: t('Hay cambios hechos a la vez en dos dispositivos. Elige cuál quieres.'), tono: 'aviso' };
  }
  // Sin conexión.
  if (estado.fase === 'sin-conexion') {
    // Con o sin cambios esperando.
    const largo = estado.pendientes > 0 ? t('{0} · sin conexión. Se subirán al volver internet.', textoPendientes(estado.pendientes)) : t('Sin conexión. Puedes seguir trabajando.');
    // En la cabecera, con el número de cambios que esperan.
    const corto = estado.pendientes > 0 ? t('Sin conexión · {0}', estado.pendientes) : t('Sin conexión');
    return { icono: 'cloud-offline-outline', corto, largo, tono: 'neutro' };
  }
  // Trabajando.
  if (estado.fase === 'sincronizando') return { icono: 'sync-outline', corto: t('Subiendo…'), largo: t('Sincronizando…'), tono: 'neutro' };
  // Cambios sin subir.
  if (estado.fase === 'pendiente') {
    // Singular o plural en la cabecera.
    const corto = estado.pendientes === 1 ? t('1 pendiente') : t('{0} pendientes', estado.pendientes);
    return { icono: 'cloud-upload-outline', corto, largo: textoPendientes(estado.pendientes), tono: 'neutro' };
  }
  // Parado (aún no ha empezado).
  if (estado.fase === 'parado') return { icono: 'pause-circle-outline', corto: t('En pausa'), largo: t('La sincronización está en pausa.'), tono: 'neutro' };
  // Todo al día.
  return { icono: 'cloud-done-outline', corto: t('Sincronizado'), largo: t('Todo está subido y al día.'), tono: 'bien' };
}

// «hoy a las 12:30» o «1 dic 2026 a las 12:30» (para la última sincronización).
export function textoUltimaSync(fecha: string | null, ahora: Date = new Date()): string {
  // Sin ninguna todavía.
  if (!fecha) return t('Todavía no');
  // Momento de la sincronización.
  const momento = new Date(fecha);
  // Hora con dos cifras.
  const hora = `${String(momento.getHours()).padStart(2, '0')}:${String(momento.getMinutes()).padStart(2, '0')}`;
  // Día en formato 'AAAA-MM-DD' (en la hora del dispositivo).
  const dia = `${momento.getFullYear()}-${String(momento.getMonth() + 1).padStart(2, '0')}-${String(momento.getDate()).padStart(2, '0')}`;
  // ¿Es de hoy?
  if (momento.toDateString() === ahora.toDateString()) return t('Hoy a las {0}', hora);
  // Otro día.
  return t('{0} a las {1}', fechaCorta(dia), hora);
}

// -----------------------------------------------------------------------------
// Conflictos
// -----------------------------------------------------------------------------
// Lo que hace falta de los datos de la app para nombrar cuentas y calcular saldos.
export interface ContextoConflicto {
  cuentas: Cuenta[]; // Cuentas actuales.
  movimientos: Movimiento[]; // Movimientos actuales.
  transferencias: Transferencia[]; // Transferencias actuales.
  moneda: CodigoMoneda; // Moneda de la app.
  privado?: boolean; // ¿Modo privado? (los importes salen como «•••• €»).
}

// Un importe con su moneda, o tapado en modo privado.
const dinero = (importe: number, contexto: ContextoConflicto): string => (contexto.privado ? ocultarImporte(contexto.moneda) : formatearMoneda(importe, contexto.moneda));

// Un lado del conflicto, listo para pintar.
export interface LadoConflicto {
  encabezado: string; // «Ahora (iPhone)»...
  lineas: string[]; // «Importe: 12,00 €»...
}

// Un conflicto en palabras.
export interface ConflictoEnPalabras {
  titulo: string; // «Gasto «Cena»».
  explicacion: string; // Qué ha pasado.
  aplicada: LadoConflicto; // Lo que ha quedado.
  descartada: LadoConflicto; // Lo que se quedó fuera.
  botonAplicada: string; // Botón que deja lo que hay.
  botonDescartada: string; // Botón que recupera lo otro.
}

// Texto de un valor cualquiera (o vacío).
const texto = (valor: unknown): string => (typeof valor === 'string' ? valor : '');
// Número de un valor cualquiera (o 0).
const numero = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) ? valor : 0);

// Nombre de una cuenta a partir de su id.
function nombreCuenta(id: unknown, contexto: ContextoConflicto): string {
  // Sin cuenta.
  if (typeof id !== 'string') return t('Sin cuenta');
  // Nombre, o aviso de que ya no existe.
  return contexto.cuentas.find((c) => c.id === id)?.nombre ?? t('Cuenta borrada');
}

// Saldo que se vería: el saldo inicial más el efecto de los movimientos y transferencias de la cuenta (en céntimos).
function saldoVisible(cuentaId: string, saldoInicial: unknown, contexto: ContextoConflicto): number {
  // Lo que cambian los movimientos y las transferencias, en céntimos.
  const efecto = efectosPorCuenta(contexto.movimientos, contexto.transferencias).get(cuentaId) ?? 0;
  // Saldo en euros.
  return (centimos(numero(saldoInicial)) + efecto) / 100;
}

// Nombre de cada campo en pantalla.
function etiquetaCampo(campo: string): string {
  // Nombres conocidos.
  const etiquetas: Record<string, string> = {
    nombre: t('Nombre'), banco: t('Banco'), iban: t('IBAN'), tipo: t('Tipo'), saldoInicial: t('Saldo'), saldo: t('Saldo'),
    color: t('Color'), icono: t('Icono'), tae: t('TAE'), abonoIntereses: t('Abono de intereses'), irpf: t('Descontar impuestos'),
    rentabilidadEsperada: t('Rentabilidad esperada'), aportacionMensual: t('Aportación al mes'), importe: t('Importe'),
    fecha: t('Fecha'), categoriaId: t('Categoría'), cuentaId: t('Cuenta'), nota: t('Nota'), recurrenteId: t('Plan mensual'),
    tickets: t('Fotos del ticket'), diaDelMes: t('Día del mes'), meta: t('Meta'), ahorrado: t('Apartado'), limite: t('Límite al mes'),
    secciones: t('Reparto'), base: t('Base del reparto'), valor: t('Moneda'),
    desdeId: t('Desde'), hastaId: t('Hacia'),
    isin: t('ISIN'), simbolo: t('Símbolo'), participaciones: t('Participaciones'), estimadas: t('Participaciones estimadas'),
    valorReferencia: t('Valor'), fechaReferencia: t('Fecha del valor'), precioCompra: t('Precio de compra'),
  };
  // El conocido o uno genérico.
  return etiquetas[campo] ?? t('Otro ajuste');
}

// Valor de un campo en palabras.
function valorCampo(campo: string, datos: Datos, id: string, contexto: ContextoConflicto, tipo: TipoRegistro): string {
  // Valor guardado.
  const valor = datos[campo];
  // El saldo se calcula a partir del inicial.
  if (campo === 'saldoInicial') return dinero(saldoVisible(id, valor, contexto), contexto);
  // La marca de «estimadas» solo está cuando es que sí.
  if (campo === 'estimadas') return valor ? t('Sí') : t('No');
  // Sin valor.
  if (valor === null || valor === undefined || valor === '') return campo === 'cuentaId' || campo === 'desdeId' || campo === 'hastaId' ? t('Sin cuenta') : t('Vacío');
  // Importes.
  if (['importe', 'meta', 'ahorrado', 'limite', 'aportacionMensual', 'valorReferencia', 'precioCompra'].includes(campo)) return dinero(numero(valor), contexto);
  // Porcentajes.
  if (campo === 'tae' || campo === 'rentabilidadEsperada') return `${numero(valor)} %`;
  // Las participaciones dicen cuánto tienes: tapadas en modo privado.
  if (campo === 'participaciones') return contexto.privado ? CIFRA_OCULTA : numeroATexto(numero(valor), 8);
  // Fechas.
  if (campo === 'fecha' || campo === 'fechaReferencia') return fechaCorta(texto(valor));
  // Cuenta y categoría, por su nombre.
  if (campo === 'cuentaId' || campo === 'desdeId' || campo === 'hastaId') return nombreCuenta(valor, contexto);
  if (campo === 'categoriaId') return buscarCategoria(texto(valor)).nombre;
  // Tipo de inversión.
  if (campo === 'tipo' && tipo === 'posicion') return infoTipoPosicion(valor as TipoPosicion).etiqueta;
  // Tipo de cuenta o de movimiento.
  if (campo === 'tipo') return valor === 'gasto' ? t('Gasto') : valor === 'ingreso' ? t('Ingreso') : infoTipoCuenta(valor as TipoCuenta).etiqueta;
  // Sí o no.
  if (typeof valor === 'boolean') return valor ? t('Sí') : t('No');
  // Fotos.
  if (campo === 'tickets') return t('{0} fotos', Array.isArray(valor) ? valor.length : 0);
  // Reparto: cada sección con su porcentaje.
  if (campo === 'secciones' && Array.isArray(valor)) return (valor as { nombre: string; porcentaje: number }[]).map((s) => `${t(s.nombre)} ${s.porcentaje} %`).join(', ');
  // Base del reparto.
  if (campo === 'base') return valor === 'tras-fijos' ? t('Después de los gastos fijos') : t('Sobre los ingresos');
  // Colores e iconos no se pueden leer como texto.
  if (campo === 'color' || campo === 'icono') return t('Distinto en cada dispositivo');
  // El resto, tal cual (un número sin formato conocido podría ser dinero: tapado en modo privado).
  return contexto.privado && typeof valor === 'number' && campo !== 'diaDelMes' ? CIFRA_OCULTA : String(valor);
}

// Nombre del elemento afectado («Gasto «Cena»», «Cuenta «Ahorro»»...).
function tituloElemento(conflicto: Conflicto, contexto: ContextoConflicto): string {
  // Datos más útiles para nombrarlo: lo que hay puesto o, si se borró, lo descartado.
  const datos: Datos = conflicto.aplicada.datos ?? conflicto.descartada.datos;
  // Según el tipo.
  switch (conflicto.tipo) {
    case 'cuenta':
      return t('Cuenta «{0}»', texto(datos.nombre));
    case 'movimiento': {
      // Nota o, si no tiene, su categoría.
      const nombre = texto(datos.nota) || buscarCategoria(texto(datos.categoriaId)).nombre;
      return datos.tipo === 'ingreso' ? t('Ingreso «{0}»', nombre) : t('Gasto «{0}»', nombre);
    }
    case 'transferencia':
      // Nota o, si no tiene, de dónde a dónde.
      return t('Transferencia «{0}»', texto(datos.nota) || `${nombreCuenta(datos.desdeId, contexto)} → ${nombreCuenta(datos.hastaId, contexto)}`);
    case 'recurrente':
      return datos.tipo === 'ingreso' ? t('Ingreso mensual «{0}»', texto(datos.nombre)) : t('Gasto fijo «{0}»', texto(datos.nombre));
    case 'objetivo':
      return t('Objetivo «{0}»', texto(datos.nombre));
    case 'posicion':
      return t('Inversión «{0}»', nombreVisible(texto(datos.nombre)));
    case 'categoria':
      return t('Categoría «{0}»', texto(datos.nombre));
    case 'presupuesto':
      return t('Presupuesto de «{0}»', buscarCategoria(conflicto.registroId).nombre);
    case 'ajuste':
      return conflicto.registroId === 'moneda' ? t('Moneda') : t('Reparto de ingresos');
    default:
      return t('Otro ajuste');
  }
}

// Campos que se enseñan de algo borrado (los que sirven para reconocerlo).
const CAMPOS_RESUMEN = ['nombre', 'importe', 'fecha', 'categoriaId', 'cuentaId', 'desdeId', 'hastaId', 'nota', 'meta', 'saldoInicial', 'limite', 'isin', 'participaciones', 'valorReferencia'];

// Convierte un conflicto en texto para la pantalla.
export function describirConflicto(conflicto: Conflicto, contexto: ContextoConflicto): ConflictoEnPalabras {
  // ¿Es un borrado contra una edición?
  const borrado = conflicto.clase === 'borrado';
  // Campos a enseñar.
  const campos = borrado ? CAMPOS_RESUMEN.filter((c) => conflicto.descartada.datos[c] !== undefined && conflicto.descartada.datos[c] !== '') : conflicto.campos;
  // Líneas de un lado.
  const lineas = (datos: Datos | null): string[] =>
    datos ? campos.map((c) => `${etiquetaCampo(c)}: ${valorCampo(c, datos, conflicto.registroId, contexto, conflicto.tipo)}`) : [t('Borrado')];
  // Resultado.
  return {
    titulo: tituloElemento(conflicto, contexto),
    explicacion: borrado
      ? t('Se borró en {0} y a la vez se cambió en {1}. De momento está borrado.', conflicto.aplicada.dispositivo, conflicto.descartada.dispositivo)
      : t('Se cambió a la vez en {0} y en {1}.', conflicto.aplicada.dispositivo, conflicto.descartada.dispositivo),
    aplicada: { encabezado: t('Ahora ({0})', conflicto.aplicada.dispositivo), lineas: lineas(conflicto.aplicada.datos) },
    descartada: { encabezado: t('La otra versión ({0})', conflicto.descartada.dispositivo), lineas: lineas(conflicto.descartada.datos) },
    botonAplicada: borrado ? t('Dejarlo borrado') : t('Dejar como está'),
    botonDescartada: borrado ? t('Recuperarlo') : t('Usar la otra versión'),
  };
}

// =============================================================================
// ASISTENTE · TIPOS DE DATOS
// -----------------------------------------------------------------------------
// El asistente responde dudas SIN internet: busca la pregunta en una base de
// conocimiento que viaja dentro de la app (carpeta conocimiento/) y, para las
// preguntas sobre tus números ("¿cuánto puedo gastar hoy?"), calcula la
// respuesta con tus datos, en el propio móvil.
// =============================================================================

// Temas en los que se agrupan las respuestas (sirven para ordenar la base y para las pruebas).
export type Tema =
  | 'charla' // Saludos, gracias, quién eres...
  | 'app' // Uso general de la app.
  | 'cuentas' // Cuentas, saldos, intereses y previsión.
  | 'movimientos' // Gastos, ingresos, categorías y extractos.
  | 'plan' // Ingresos mensuales, gastos fijos, reparto y capacidad de gasto.
  | 'resumen' // Pestaña Resumen, periodos y gráficos.
  | 'mercados' // Pantalla de inversión y mercados.
  | 'seguridad' // Código, Face ID, cifrado y copias.
  | 'problemas' // Algo no funciona.
  | 'finanzas' // Finanzas personales: presupuesto, ahorro, deudas...
  | 'inversion' // Conceptos de inversión.
  | 'impuestos' // IRPF, renta, IVA...
  | 'tus-datos' // Respuestas calculadas con tus datos.
  | 'calculadoras'; // Cálculos con los números que escribes.

// Pantallas a las que una respuesta puede llevar con un botón "Ir a...".
export type Destino =
  | 'inicio' // Pestaña Inicio.
  | 'resumen' // Pestaña Resumen.
  | 'movimientos' // Pestaña Movimientos.
  | 'plan' // Pestaña Plan.
  | 'ajustes' // Pestaña Ajustes.
  | 'inversion' // Pantalla de inversión y mercados.
  | 'extracto' // Importar el extracto del banco.
  | 'nuevaCuenta' // Formulario de cuenta nueva.
  | 'nuevoGasto' // Formulario para apuntar un gasto.
  | 'nuevoIngreso' // Formulario para apuntar un ingreso extra.
  | 'nuevaTransferencia' // Formulario de transferencia entre cuentas.
  | 'nuevoFijo' // Formulario de gasto fijo nuevo.
  | 'nuevoIngresoMensual' // Formulario de ingreso mensual nuevo.
  | 'nuevaCategoria'; // Formulario de categoría propia nueva.

// Respuestas que se calculan en el momento (con tus datos o con los números de la pregunta).
export type IdCalculo =
  | 'capacidad' // Cuánto puedes gastar este mes y hoy.
  | 'dinero-total' // Cuánto dinero tienes entre todas las cuentas.
  | 'gasto-mes' // Cuánto llevas gastado este mes.
  | 'ingresos-mes' // Cuánto has ingresado este mes.
  | 'balance-mes' // Lo que te sobra (o falta) este mes.
  | 'categoria-top' // En qué gastas más.
  | 'estado-mes' // Cómo vas este mes.
  | 'fin-de-mes' // Si llegarás a fin de mes a este ritmo.
  | 'gastos-fijos' // Tus gastos fijos y cuándo se pagan.
  | 'ingresos-fijos' // Tus ingresos mensuales.
  | 'cuentas-lista' // Tus cuentas, de más a menos dinero.
  | 'inversiones' // Tu dinero invertido y lo que esperas ganar.
  | 'intereses' // Intereses ganados este mes.
  | 'ultimos-movimientos' // Últimos gastos e ingresos apuntados.
  | 'comparar-mes' // Este mes frente al anterior.
  | 'reparto-actual' // Tu reparto de gasto, ahorro e inversión.
  | 'objetivo-ahorro' // Cuánto deberías ahorrar e invertir este mes.
  | 'resumen-general' // Un resumen de todo.
  | 'calc-irpf' // IRPF del ahorro de una ganancia.
  | 'calc-irpf-sueldo' // IRPF aproximado de un sueldo bruto.
  | 'calc-interes' // Interés compuesto.
  | 'calc-objetivo' // Cuánto ahorrar al mes para llegar a una cifra.
  | 'calc-porcentaje' // Qué es el X % de una cantidad.
  | 'calc-72' // En cuántos años se duplica el dinero.
  | 'fecha-hoy'; // Qué día es hoy.

// Una entrada de la base de conocimiento: una duda con sus formas de preguntarla y su respuesta.
export interface Entrada {
  id: string; // Identificador único (por ejemplo, 'cuenta-anadir').
  tema: Tema; // Tema al que pertenece.
  preguntas: string[]; // Formas de preguntarlo. La primera es la que se enseña como sugerencia.
  claves?: string[]; // Palabras sueltas que también apuntan a esta respuesta.
  respuesta: string; // Texto de la respuesta (**negrita** permitida). Si hay cálculo, es el texto de apoyo.
  ir?: Destino; // Pantalla a la que lleva el botón de la respuesta (opcional).
  calculo?: IdCalculo; // Si la respuesta se calcula en el momento (opcional).
  relacionadas?: string[]; // Ids de otras entradas que se ofrecen después (opcional).
}

// Una pregunta sugerida (los "chips" que se pueden tocar).
export interface Sugerencia {
  id: string; // Id de la entrada.
  pregunta: string; // Texto que se ve y que se envía al tocarla.
}

// Seguridad con la que el asistente cree haber entendido la pregunta.
export type Confianza = 'alta' | 'media' | 'baja';

// Lo que devuelve el asistente a cada pregunta.
export interface Respuesta {
  texto: string; // Texto de la respuesta.
  ir?: Destino; // Pantalla a la que se puede ir (opcional).
  sugerencias: Sugerencia[]; // Preguntas relacionadas o alternativas.
  confianza: Confianza; // Si está seguro de haberla entendido.
  entradaId?: string; // Entrada usada (vacío si no entendió la pregunta).
  consulta?: string; // Pregunta tal como se entendió (con los números de la anterior si los reutiliza).
}

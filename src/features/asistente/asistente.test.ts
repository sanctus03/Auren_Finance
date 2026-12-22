// Pruebas automáticas del asistente: limpieza del texto, base de conocimiento,
// búsqueda (con faltas y frases distintas), calculadoras, respuestas con tus
// datos y que nunca se quede sin responder.

// Formato de importes.
import { formatearMoneda } from '@/compartido/formato';
// Datos de ejemplo de la app.
import { crearDatosEjemplo } from '@/datos/datosEjemplo';
// Modo privado: cifras ocultas.
import { ocultarImporte, taparCifras } from '@/features/privacidad/privacidad';
// Reparto inicial (para los datos vacíos).
import { REPARTO_INICIAL } from '@/features/reparto/tipos';
// Motor del asistente.
import { combinarCantidades, LONGITUD_MAXIMA, responder, sugerenciasIniciales, TEMAS_INICIALES, UMBRAL_ALTO, UMBRAL_MEDIO } from './asistente';
// Números de las preguntas.
import { extraerCantidades, leerNumero } from './calculadoras';
// Base de conocimiento.
import { BASE_CONOCIMIENTO } from './conocimiento';
// Botones "Ir a...".
import { datosDestino } from './destinos';
// Negritas de los mensajes.
import { partirNegritas } from './formatoMensaje';
// Datos de las respuestas.
import type { DatosAsistente } from './respuestas';
// Limpieza del texto.
import { distancia, normalizar } from './texto';

// Fecha fija para que las pruebas den siempre lo mismo (15 de marzo de 2026).
const AHORA = new Date(2026, 2, 15, 12, 0, 0);
// Formato de importes en euros.
const dinero = (importe: number) => formatearMoneda(importe, 'EUR');
// Datos de ejemplo de la app en esa fecha.
const DATOS: DatosAsistente = { ...crearDatosEjemplo(AHORA), hoy: '2026-03-15', dinero };
// Datos de alguien que acaba de instalar la app (sin nada apuntado).
const VACIOS: DatosAsistente = { cuentas: [], movimientos: [], recurrentes: [], reparto: REPARTO_INICIAL, baseReparto: 'ingresos', hoy: '2026-03-15', dinero };

// Comprueba que un texto no tiene restos de un cálculo fallido.
function sinErrores(texto: string): void {
  // No debe estar vacío.
  expect(texto.trim().length).toBeGreaterThan(0);
  // Ni mostrar valores rotos.
  expect(texto).not.toMatch(/NaN|undefined|Infinity|null|\[object/);
}

// Limpieza del texto.
describe('texto', () => {
  // Quita tildes, mayúsculas y signos.
  it('normaliza tildes, mayúsculas y signos', () => {
    // Misma pregunta escrita de dos formas.
    expect(normalizar('¿Cuánto GASTÉ?')).toBe(normalizar('cuanto gaste'));
  });

  // Las letras repetidas de más no estorban.
  it('reduce las letras repetidas', () => {
    // "holaaaa" se entiende como "hola".
    expect(normalizar('holaaaa')).toBe(normalizar('hola'));
  });

  // Distancia entre palabras (para entender faltas).
  it('mide las diferencias entre palabras', () => {
    // Una letra cambiada.
    expect(distancia('gasto', 'gaste', 2)).toBe(1);
    // Iguales.
    expect(distancia('ahorro', 'ahorro', 2)).toBe(0);
    // Muy distintas: pasa del máximo.
    expect(distancia('hola', 'inversion', 2)).toBeGreaterThan(2);
  });
});

// Números de las preguntas.
describe('números', () => {
  // Miles con punto, miles con coma y decimales.
  it('lee los números como se escriben en España', () => {
    // Punto de miles.
    expect(leerNumero('10.000')).toBe(10000);
    // Coma de miles (tres cifras detrás).
    expect(leerNumero('1,500')).toBe(1500);
    // Coma decimal.
    expect(leerNumero('2,5')).toBe(2.5);
  });

  // Reconoce qué es cada número.
  it('distingue porcentajes, plazos y aportaciones', () => {
    // Unidades de cada cantidad.
    const unidades = extraerCantidades('200 € al mes al 7 % durante 30 años').map((c) => c.unidad);
    // Hay aportación mensual, porcentaje y años.
    expect(unidades).toEqual(expect.arrayContaining(['al-mes', 'porcentaje', 'anios']));
  });
});

// Base de conocimiento.
describe('base de conocimiento', () => {
  // Muchas entradas y muchas formas de preguntar.
  it('es grande', () => {
    // Más de 200 respuestas.
    expect(BASE_CONOCIMIENTO.length).toBeGreaterThan(200);
    // Más de 1.000 formas de preguntar.
    expect(BASE_CONOCIMIENTO.reduce((suma, e) => suma + e.preguntas.length, 0)).toBeGreaterThan(1000);
  });

  // Sin ids repetidos.
  it('no repite ids', () => {
    // Lista de ids.
    const ids = BASE_CONOCIMIENTO.map((e) => e.id);
    // Igual de larga que sin repetidos.
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Cada entrada está completa.
  it('cada entrada tiene preguntas y respuesta', () => {
    // Revisamos todas.
    for (const entrada of BASE_CONOCIMIENTO) {
      // Al menos una forma de preguntar.
      expect(entrada.preguntas.length).toBeGreaterThan(0);
      // Respuesta fija o calculada.
      expect(entrada.respuesta.length > 0 || !!entrada.calculo).toBe(true);
    }
  });

  // Las relacionadas existen.
  it('las relacionadas apuntan a entradas que existen', () => {
    // Ids existentes.
    const ids = new Set(BASE_CONOCIMIENTO.map((e) => e.id));
    // Relacionadas que no existen.
    const rotas = BASE_CONOCIMIENTO.flatMap((e) => (e.relacionadas ?? []).filter((id) => !ids.has(id)).map((id) => `${e.id} → ${id}`));
    // Ninguna.
    expect(rotas).toEqual([]);
  });

  // Los temas iniciales existen.
  it('las sugerencias iniciales existen', () => {
    // Una por tema.
    expect(sugerenciasIniciales()).toHaveLength(TEMAS_INICIALES.length);
  });

  // Todos los botones "Ir a..." tienen texto.
  it('cada botón "Ir a..." tiene texto', () => {
    // Revisamos las entradas con botón.
    for (const entrada of BASE_CONOCIMIENTO) if (entrada.ir) expect(datosDestino(entrada.ir).titulo.length).toBeGreaterThan(0);
  });
});

// Búsqueda.
describe('búsqueda', () => {
  // Cada forma de preguntar de la base lleva a su propia respuesta.
  it('cada pregunta de la base encuentra su respuesta', () => {
    // Preguntas que llevan a otra entrada.
    const fallos: string[] = [];
    // Probamos todas.
    for (const entrada of BASE_CONOCIMIENTO) {
      // Cada forma de preguntar.
      for (const pregunta of entrada.preguntas) {
        // Respuesta.
        const respuesta = responder(pregunta, DATOS);
        // Si no es la suya, la apuntamos.
        if (respuesta.entradaId !== entrada.id) fallos.push(`${entrada.id} ← «${pregunta}» → ${respuesta.entradaId}`);
      }
    }
    // Ninguna falla.
    expect(fallos).toEqual([]);
  });

  // Frases distintas, faltas de ortografía y abreviaturas.
  it('entiende frases con otras palabras, faltas y abreviaturas', () => {
    // Pregunta y entrada esperada.
    const casos: [string, string][] = [
      ['ok', 'vale'], // Abreviatura.
      ['en q gasto mas', 'categoria-top'], // "q" por "qué".
      ['como pngo el pin', 'codigo-poner'], // Falta de ortografía.
      ['cuanto me he gastado este mes', 'gasto-mes'], // Otra forma.
      ['cuanto puedo gastar hoy', 'capacidad'], // Lo más típico.
      ['activar face id', 'faceid-activar'], // Seguridad.
      ['olvide el codigo', 'codigo-olvidado'], // Sin tildes.
      ['como añado un gasto fijo', 'fijo-anadir'], // Plan mensual.
      ['que fijos me quedan por pagar', 'gastos-fijos'], // Con tus datos.
      ['gasto mas que el mes pasado', 'comparar-mes'], // Comparación.
      ['bitcoin', 'criptomonedas'], // Una sola palabra.
      ['hipoteca fija o variable', 'hipoteca'], // Finanzas.
      ['la app no carga', 'pantalla-error'], // Problemas.
      ['como importo el extracto del banco', 'extracto-importar'], // Extracto.
      ['resumen de mis cuentas', 'resumen-general'], // Resumen con tus datos.
      ['cuanto debo ahorrar', 'cuanto-ahorrar'], // Ahorro.
      ['que tiempo hace', 'fuera-de-tema'], // Fuera de tema.
      ['tramos irpf', 'irpf-tramos-general'], // Tramos del IRPF.
      ['como hago la renta', 'renta-pasos'], // Declaración de la renta.
      ['hasta cuando hay para hacer la renta', 'renta-plazos'], // Plazos.
      ['me equivoque en la declaracion', 'renta-corregir'], // Corregir la renta.
      ['tengo que hacer la renta si gano 18000', 'obligado-declarar'], // Obligación de declarar.
      ['que modelos hay que presentar', 'modelos-hacienda'], // Formularios.
      ['como tributan los fondos', 'fondos-impuestos'], // Fondos.
      ['como tributan los etf', 'etf-impuestos'], // ETF.
      ['dividendos de usa', 'dividendos-impuestos'], // Dividendos extranjeros.
      ['cambiar bitcoin por ethereum tributa', 'cripto-impuestos'], // Cripto.
      ['letras del tesoro impuestos', 'letras-impuestos'], // Letras.
      ['como declaro degiro', 'broker-extranjero-impuestos'], // Bróker extranjero.
      ['hacienda controla bizum', 'bizum-hacienda'], // Bizum.
      ['si me suben el sueldo cobro menos', 'tipo-marginal'], // Tipo marginal.
    ];
    // Entrada a la que lleva cada pregunta.
    const obtenidas = casos.map(([pregunta]) => responder(pregunta, DATOS).entradaId);
    // Son las esperadas.
    expect(obtenidas).toEqual(casos.map(([, id]) => id));
  });

  // Con los números de la pregunta, elige la calculadora correcta.
  it('elige la calculadora por los números', () => {
    // Pregunta y entrada esperada.
    const casos: [string, string][] = [
      ['¿Cuánto IRPF pago si gano 10.000 €?', 'calc-irpf'], // Impuestos del ahorro.
      ['cuanto irpf pago si gano 10.000 € en bolsa', 'calc-irpf'], // Ganancia de bolsa.
      ['¿Cuánto IRPF pago con un sueldo de 30.000 €?', 'calc-irpf-sueldo'], // IRPF de un sueldo.
      ['cuanto cobro neto con 40.000 brutos', 'calc-irpf-sueldo'], // De bruto a neto.
      ['1800 euros brutos al mes en 14 pagas irpf', 'calc-irpf-sueldo'], // Sueldo mensual con pagas.
      ['irpf de 2000 € al mes', 'calc-irpf-sueldo'], // Sueldo al mes.
      ['cuanto es el 21% de 80', 'calc-porcentaje'], // Porcentaje.
      ['quiero ahorrar 3000 € en 12 meses', 'calc-objetivo'], // Objetivo.
      ['10000 € al 5% 10 años', 'calc-interes'], // Interés compuesto.
      ['200 € al mes al 7% 30 años', 'calc-interes'], // Aportación mensual.
      ['en cuanto tiempo duplico mi dinero al 8%', 'regla-72'], // Duplicar.
    ];
    // Entrada a la que lleva cada pregunta.
    const obtenidas = casos.map(([pregunta]) => responder(pregunta, DATOS).entradaId);
    // Son las esperadas.
    expect(obtenidas).toEqual(casos.map(([, id]) => id));
  });
});

// Calculadoras.
describe('calculadoras', () => {
  // IRPF del ahorro por tramos.
  it('calcula el IRPF del ahorro por tramos', () => {
    // 6.000 × 19 % + 4.000 × 21 % = 1.980 € (desde la 1.7.5 los importes de 4 cifras también llevan punto de miles).
    expect(responder('¿Cuánto IRPF pago si gano 10.000 €?', DATOS).texto).toMatch(/1\.980,00\s€/); // (el espacio antes del € es uno especial que no se parte)
  });

  // IRPF de un sueldo bruto.
  it('estima el IRPF de un sueldo', () => {
    // 30.000 € brutos: 4.927,80 € de IRPF y 23.128,20 € netos.
    const texto = responder('¿Cuánto IRPF pago con un sueldo de 30.000 €?', DATOS).texto;
    // IRPF.
    expect(texto).toMatch(/4\.927,80\s€/);
    // Neto anual.
    expect(texto).toMatch(/23\.128,20\s€/);
  });

  // Sueldo mensual con pagas extra.
  it('pasa el sueldo mensual a anual con las pagas', () => {
    // 1.800 € × 14 pagas = 25.200 € brutos al año.
    expect(responder('1800 euros brutos al mes en 14 pagas irpf', DATOS).texto).toMatch(/25\.200,00\s€/);
  });

  // Sin cifra, explica cómo preguntar.
  it('pide el sueldo si no lo dices', () => {
    // Sin números.
    expect(responder('calculadora de sueldo neto', DATOS).texto).toContain('bruto');
  });

  // Interés compuesto con aportaciones.
  it('calcula el interés compuesto con aportaciones', () => {
    // 200 € al mes al 7 % durante 30 años.
    expect(responder('200 € al mes al 7% 30 años', DATOS).texto).toContain('233.890,52');
  });

  // Cuánto apartar para un objetivo.
  it('reparte un objetivo entre los meses', () => {
    // 3.000 € en 12 meses = 250 € al mes.
    expect(responder('quiero ahorrar 3000 € en 12 meses', DATOS).texto).toContain('250');
  });

  // Porcentaje de una cantidad.
  it('calcula porcentajes', () => {
    // El 21 % de 80 es 16,8.
    expect(responder('cuanto es el 21% de 80', DATOS).texto).toContain('16,8');
  });

  // Años para duplicar.
  it('calcula los años para duplicar el dinero', () => {
    // Al 8 %, unos 9 años.
    expect(responder('en cuanto tiempo duplico mi dinero al 8%', DATOS).texto).toMatch(/9 años/);
  });
});

// Respuestas con tus datos.
describe('respuestas con tus datos', () => {
  // Entradas que se calculan.
  const calculadas = BASE_CONOCIMIENTO.filter((e) => e.calculo);

  // Con los datos de ejemplo, todas responden bien.
  it('responden con los datos de ejemplo', () => {
    // Cada una con su primera pregunta.
    for (const entrada of calculadas) sinErrores(responder(entrada.preguntas[0], DATOS).texto);
  });

  // Sin datos, también responden (explicando qué falta).
  it('responden sin ningún dato apuntado', () => {
    // Cada una con su primera pregunta.
    for (const entrada of calculadas) sinErrores(responder(entrada.preguntas[0], VACIOS).texto);
  });

  // La capacidad coincide con la de la app.
  it('la capacidad da cifras en euros', () => {
    // Respuesta a la pregunta más típica.
    const respuesta = responder('¿Cuánto puedo gastar hoy?', DATOS);
    // Habla de euros y de lo que queda al día.
    expect(respuesta.texto).toMatch(/€/);
    // Con un botón para ir al resumen.
    expect(respuesta.ir).toBe('resumen');
  });
});

// Nunca se queda sin respuesta.
describe('respuestas de reserva', () => {
  // Texto sin sentido.
  it('si no entiende, ofrece temas en vez de inventar', () => {
    // Pregunta sin sentido.
    const respuesta = responder('asdfgh qwerty', DATOS);
    // Confianza baja.
    expect(respuesta.confianza).toBe('baja');
    // Con sugerencias para tocar.
    expect(respuesta.sugerencias.length).toBeGreaterThan(0);
  });

  // Pregunta vacía.
  it('pide la duda si el mensaje está vacío', () => {
    // Solo espacios.
    const respuesta = responder('   ', DATOS);
    // Responde algo.
    expect(respuesta.texto.length).toBeGreaterThan(0);
  });

  // Textos raros no la rompen.
  it('aguanta emojis, símbolos y textos muy largos', () => {
    // Casos raros.
    const raros = ['😀😀😀', '???', '1234567890', '€€€ %%%', 'a'.repeat(5000), 'gasto '.repeat(400), '<script>alert(1)</script>'];
    // Ninguno lanza error y todos responden algo.
    for (const texto of raros) sinErrores(responder(texto, DATOS).texto);
  });

  // Corta las preguntas demasiado largas.
  it('tiene un límite de longitud', () => {
    // El límite es razonable.
    expect(LONGITUD_MAXIMA).toBeGreaterThanOrEqual(200);
  });

  // Responde rápido incluso con muchas preguntas.
  it('responde en pocos milisegundos', () => {
    // Inicio.
    const inicio = Date.now();
    // 200 preguntas.
    for (let i = 0; i < 200; i++) responder('¿cuánto puedo gastar este mes?', DATOS);
    // Media por pregunta por debajo de 25 ms.
    expect((Date.now() - inicio) / 200).toBeLessThan(25);
  });
});

// Conversación.
describe('conversación', () => {
  // Pregunta y respuesta encadenadas como en el chat.
  function seguir(anterior: string, nueva: string) {
    // Primera respuesta.
    const primera = responder(anterior, DATOS);
    // Segunda con el contexto que guarda la pantalla.
    return responder(nueva, DATOS, { anterior: primera.consulta ?? anterior, ultimaEntrada: primera.entradaId });
  }

  // Preguntas cortas encadenadas.
  it('entiende "¿y en qué?" después de preguntar cuánto has gastado', () => {
    // Lleva a las categorías en las que más gastas.
    expect(seguir('¿Cuánto me he gastado este mes?', '¿y en qué?').entradaId).toBe('categoria-top');
  });

  // Repite una calculadora cambiando solo los números.
  it('repite la calculadora con los números nuevos', () => {
    // IRPF con otra ganancia.
    const irpf = seguir('¿Cuánto IRPF pago si gano 10.000 €?', '¿y si gano 60.000?');
    // Misma calculadora.
    expect(irpf.entradaId).toBe('calc-irpf');
    // Con la ganancia nueva.
    expect(irpf.texto).toMatch(/60\.000,00\s€/);
    // Interés compuesto con otro plazo: mantiene el dinero y el %.
    const interes = seguir('10000 € al 5% 10 años', '¿y a 20 años?');
    // Misma calculadora.
    expect(interes.entradaId).toBe('calc-interes');
    // 10.000 € al 5 % durante 20 años son 26.532,98 €.
    expect(interes.texto).toContain('26.532,98');
    // Regla del 72 con otro porcentaje.
    expect(seguir('¿Qué es la regla del 72?', '¿y al 4 %?').texto).toContain('17,7 años');
  });

  // Una pregunta nueva con números no se confunde con un seguimiento.
  it('no repite la calculadora si es otra pregunta', () => {
    // "Tengo 2 cuentas" no es un cálculo de IRPF.
    expect(seguir('¿Cuánto IRPF pago si gano 10.000 €?', 'tengo 2 cuentas').entradaId).not.toBe('calc-irpf');
  });

  // Junta los números de la anterior con los nuevos.
  it('combina los números: los nuevos sustituyen a los del mismo tipo', () => {
    // Cambia el plazo; quedan el dinero y el porcentaje.
    expect(combinarCantidades('10000 € al 5% 10 años', 'y a 20 años')).toBe('10000 € al 5 % 20 años');
  });

  // Las respuestas entendidas ofrecen cómo seguir.
  it('las respuestas proponen preguntas relacionadas', () => {
    // Respuesta a una pregunta clara.
    const respuesta = responder('¿Qué es un fondo indexado?', DATOS);
    // Entendida con seguridad.
    expect(respuesta.confianza).toBe('alta');
    // Con sugerencias (como mucho 4) que no repiten la misma.
    expect(respuesta.sugerencias.length).toBeGreaterThan(0);
    // Como mucho 4.
    expect(respuesta.sugerencias.length).toBeLessThanOrEqual(4);
    // Ninguna es la propia respuesta.
    expect(respuesta.sugerencias.map((s) => s.id)).not.toContain(respuesta.entradaId);
  });

  // En modo privado el chat guarda la respuesta con cifras y sin ellas.
  it('responde igual en privado, sin decir cifras', () => {
    // Pregunta sobre tus números.
    const normal = responder('¿Cuánto dinero tengo?', DATOS);
    // La misma con el formato que oculta.
    const privada = responder('¿Cuánto dinero tengo?', { ...DATOS, dinero: () => ocultarImporte('EUR') });
    // Misma entrada, mismo botón y mismas sugerencias.
    expect([privada.entradaId, privada.ir, privada.sugerencias]).toEqual([normal.entradaId, normal.ir, normal.sugerencias]);
    // Ni la calculada en privado ni la tapada después enseñan importes.
    for (const texto of [privada.texto, taparCifras(normal.texto)]) expect(texto).not.toMatch(/\d[.,]\d{2}/);
  });

  // El umbral medio está por debajo del alto.
  it('los umbrales tienen sentido', () => {
    // Medio por encima de 0.
    expect(UMBRAL_MEDIO).toBeGreaterThan(0);
    // Y por debajo del alto.
    expect(UMBRAL_MEDIO).toBeLessThan(UMBRAL_ALTO);
  });
});

// Negritas de los mensajes.
describe('partirNegritas', () => {
  // Texto normal y en negrita.
  it('separa los trozos en negrita', () => {
    // "te quedan **300 €** hoy".
    expect(partirNegritas('te quedan **300 €** hoy')).toEqual([
      { texto: 'te quedan ', negrita: false }, // Normal.
      { texto: '300 €', negrita: true }, // Negrita.
      { texto: ' hoy', negrita: false }, // Normal.
    ]);
  });

  // Asteriscos sin cerrar.
  it('deja como texto los asteriscos sin cerrar', () => {
    // El último "**" no se cierra.
    expect(partirNegritas('a **b** c **d')).toEqual([
      { texto: 'a ', negrita: false }, // Normal.
      { texto: 'b', negrita: true }, // Negrita.
      { texto: ' c ', negrita: false }, // Normal.
      { texto: '**d', negrita: false }, // Sin cerrar: tal cual.
    ]);
  });
});

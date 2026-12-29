// =============================================================================
// PRUEBAS DE LA IMPORTACIÓN DE EXTRACTOS
// -----------------------------------------------------------------------------
// Comprueban que se encuentran bien los movimientos en extractos de distintos
// bancos (formatos de fecha e importe diferentes), que se decide bien si son
// gastos o ingresos, que se proponen categorías con sentido y que no se
// duplican movimientos que ya estaban en la app.
// =============================================================================

// Funciones a probar.
import { analizarExtracto, leerFecha, leerImportes } from './analizar';
import { adivinarCategoria } from './categorizar';
import { buscarCoincidencias, crearMovimientosImportados, limpiarConcepto, traspasoPorIban } from './comparar';
import { numeroDeCuenta, reconocerCuenta, saldoTrasImportar } from './cuenta';
// Topes del lector de PDF (la versión web).
import { demasiadoLargo } from './leerPdf.web';
import type { Cuenta } from '@/features/cuentas/tipos';
// Tipos.
import type { Movimiento } from '@/features/movimientos/tipos';
import type { Recurrente } from '@/features/plan-mensual/tipos';

// Pruebas de lectura de fechas.
describe('leerFecha', () => {
  // Formatos numéricos.
  test('entiende fechas con barras, guiones y puntos', () => {
    // Día/mes/año con 4 cifras.
    expect(leerFecha('01/11/2026 COMPRA', 2020)?.fecha).toBe('2026-11-01');
    // Año con 2 cifras.
    expect(leerFecha('5-11-26 RECIBO', 2020)?.fecha).toBe('2026-11-05');
    // Con puntos.
    expect(leerFecha('10.11.2026 NETFLIX', 2020)?.fecha).toBe('2026-11-10');
    // Formato ISO.
    expect(leerFecha('2026-11-03 Pago', 2020)?.fecha).toBe('2026-11-03');
  });

  // Sin año: se usa el de por defecto.
  test('sin año usa el año por defecto', () => {
    // 05/11 en un extracto de 2026.
    expect(leerFecha('05/11 COMPRA', 2026)?.fecha).toBe('2026-11-05');
  });

  // Meses con nombre.
  test('entiende meses escritos con letras (español e inglés)', () => {
    // Español.
    expect(leerFecha('1 nov 2026 Mercadona', 2020)?.fecha).toBe('2026-11-01');
    // Español largo.
    expect(leerFecha('3 de diciembre de 2026 Bizum', 2020)?.fecha).toBe('2026-12-03');
    // Inglés con el mes delante.
    expect(leerFecha('Nov 7, 2026 Uber', 2020)?.fecha).toBe('2026-11-07');
  });

  // No confunde importes con fechas.
  test('no confunde un importe con una fecha', () => {
    // "12,50" no es una fecha.
    expect(leerFecha('12,50 EUR', 2026)).toBeNull();
    // Un día imposible tampoco.
    expect(leerFecha('45/13/2026', 2026)).toBeNull();
  });
});

// Pruebas de lectura de importes.
describe('leerImportes', () => {
  // Formato español.
  test('formato español con miles, signo delante y detrás', () => {
    // Importes de una línea típica: importe y saldo.
    const importes = leerImportes('COMPRA MERCADONA  -45,30  1.254,70', 'es');
    // Dos importes: −45,30 con signo y 1.254,70 sin signo.
    expect(importes.map((i) => [i.valor, i.conSigno])).toEqual([
      [-45.3, true],
      [1254.7, false],
    ]);
    // Signo detrás.
    expect(leerImportes('RECIBO LUZ 65,20-', 'es')[0].valor).toBe(-65.2);
  });

  // Formato inglés.
  test('formato inglés con símbolo de moneda', () => {
    // "€1,234.56" y "-€23.40".
    expect(leerImportes('Mercadona  -€23.40  €1,234.56', 'en').map((i) => i.valor)).toEqual([-23.4, 1234.56]);
  });
});

// Pruebas del análisis completo.
describe('analizarExtracto', () => {
  // Extracto con importes con signo y saldo (formato de la mayoría de bancos españoles).
  test('extracto con signo: gastos, ingresos, saldo final y líneas que no son movimientos', () => {
    // Texto del extracto.
    const lineas = [
      'BANCO EJEMPLO · Extracto de noviembre 2026',
      'Fecha oper.  Fecha valor  Concepto  Importe  Saldo',
      'Saldo anterior  1.300,00',
      '01/11/2026  01/11/2026  COMPRA TARJ. MERCADONA VALENCIA  -45,30  1.254,70',
      '02/11/2026  02/11/2026  NETFLIX.COM  -12,99  1.241,71',
      '28/11/2026  28/11/2026  NOMINA EMPRESA SL  2.100,00  3.341,71',
      'Página 1 de 1',
    ];
    // Analizamos.
    const resultado = analizarExtracto(lineas, 2020);
    // Tres movimientos.
    expect(resultado.movimientos.map((m) => [m.fecha, m.tipo, m.importe, m.categoriaId])).toEqual([
      ['2026-11-01', 'gasto', 45.3, 'supermercado'],
      ['2026-11-02', 'gasto', 12.99, 'suscripciones'],
      ['2026-11-28', 'ingreso', 2100, 'nomina'],
    ]);
    // Todos con el tipo seguro (llevaban signo).
    expect(resultado.movimientos.every((m) => m.signoSeguro)).toBe(true);
    // Saldo final: el de la última línea.
    expect(resultado.saldoFinal).toBe(3341.71);
    // Periodo del extracto.
    expect([resultado.desde, resultado.hasta]).toEqual(['2026-11-01', '2026-11-28']);
  });

  // Extracto sin signo (columnas de cargo y abono): se decide por el saldo.
  test('sin signo, decide gasto o ingreso por cómo cambia el saldo', () => {
    // Importes sin signo: el saldo baja con los gastos y sube con los ingresos.
    const lineas = [
      'Saldo anterior 1.000,00',
      '05/11 RECIBO IBERDROLA 65,20 934,80',
      '06/11 BIZUM DE LAURA 20,00 954,80',
      '07/11 ZARA ONLINE 39,95 914,85',
      'Saldo final 914,85',
    ];
    // Analizamos un extracto de 2026 (el año sale del texto o del de por defecto).
    const resultado = analizarExtracto(lineas, 2026);
    // Tipos deducidos del saldo.
    expect(resultado.movimientos.map((m) => [m.tipo, m.signoSeguro])).toEqual([
      ['gasto', true],
      ['ingreso', true],
      ['gasto', true],
    ]);
    // Categorías propuestas.
    expect(resultado.movimientos.map((m) => m.categoriaId)).toEqual(['suministros', 'otros-ingresos', 'ropa']);
    // Saldo final indicado.
    expect(resultado.saldoFinal).toBe(914.85);
  });

  // Extracto del más reciente al más antiguo y en formato inglés (como Revolut).
  test('extracto en inglés y del más reciente al más antiguo', () => {
    // Líneas en orden inverso.
    const lineas = [
      'Account statement 2026',
      'Nov 9, 2026  Uber  €8.50  €1,191.50',
      'Nov 8, 2026  Salary ACME  €200.00  €1,200.00',
      'Nov 7, 2026  Starbucks  €4.20  €1,000.00',
      'Opening balance  €1,004.20',
    ];
    // Analizamos.
    const resultado = analizarExtracto(lineas, 2020);
    // Quedan en orden cronológico y con el tipo correcto.
    expect(resultado.movimientos.map((m) => [m.fecha, m.tipo, m.importe])).toEqual([
      ['2026-11-07', 'gasto', 4.2],
      ['2026-11-08', 'ingreso', 200],
      ['2026-11-09', 'gasto', 8.5],
    ]);
    // Saldo final: el del movimiento más reciente.
    expect(resultado.saldoFinal).toBe(1191.5);
  });

  // Sin saldo ni signo: se adivina por el concepto y queda como dudoso.
  test('sin saldo ni signo adivina por el concepto y lo marca como dudoso', () => {
    // Dos líneas sin saldo.
    const resultado = analizarExtracto(['12/11/2026 FARMACIA LOPEZ 18,60', '13/11/2026 TRANSFERENCIA RECIBIDA 50,00'], 2026);
    // Gasto y luego ingreso, ambos dudosos.
    expect(resultado.movimientos.map((m) => [m.tipo, m.signoSeguro, m.categoriaId])).toEqual([
      ['gasto', false, 'salud'],
      ['ingreso', false, 'otros-ingresos'],
    ]);
  });
});

// Pruebas de la categoría propuesta.
describe('adivinarCategoria', () => {
  // Reconoce tiendas habituales.
  test('reconoce tiendas y empresas habituales', () => {
    // Gasolinera.
    expect(adivinarCategoria('REPSOL E.S. 1234', 'gasto')).toBe('transporte');
    // Vuelo (viaje, no transporte).
    expect(adivinarCategoria('RYANAIR DAC', 'gasto')).toBe('viajes');
    // "mediodia" no es el supermercado DIA.
    expect(adivinarCategoria('MENU MEDIODIA', 'gasto')).toBe('otros-gastos');
    // Supermercado DIA.
    expect(adivinarCategoria('COMPRA DIA %', 'gasto')).toBe('supermercado');
    // Intereses.
    expect(adivinarCategoria('ABONO INTERESES', 'ingreso')).toBe('rendimientos');
  });
});

// Crea un movimiento de prueba.
function movimiento(datos: Partial<Movimiento>): Movimiento {
  // Valores por defecto y los indicados.
  return { id: 'm', tipo: 'gasto', importe: 10, fecha: '2026-11-01', categoriaId: 'otros-gastos', cuentaId: 'c1', nota: '', recurrenteId: null, ...datos };
}

// Pruebas de la comparación con lo que ya hay.
describe('buscarCoincidencias', () => {
  // Filas del extracto de prueba.
  const filas = analizarExtracto(
    [
      '01/11/2026 COMPRA MERCADONA -45,30 954,70',
      '03/11/2026 RECIBO ALQUILER PISO -750,00 204,70',
      '04/11/2026 COMPRA MERCADONA -45,30 159,40',
      '28/11/2026 NOMINA EMPRESA SL 2.050,00 2.209,40',
    ],
    2026,
  ).movimientos;
  // Fijos del plan: alquiler de 750 € y sueldo de 2.100 €.
  const recurrentes: Recurrente[] = [
    { id: 'alquiler', tipo: 'gasto', nombre: 'Alquiler', importe: 750, categoriaId: 'vivienda', cuentaId: 'c1', diaDelMes: 1 },
    { id: 'sueldo', tipo: 'ingreso', nombre: 'Nómina', importe: 2100, categoriaId: 'nomina', cuentaId: 'c1', diaDelMes: 28 },
  ];

  // Duplicados y fijos.
  test('detecta lo ya apuntado y enlaza los fijos sin marcar', () => {
    // Ya estaba apuntada una compra de 45,30 el 2 de noviembre (un día después).
    const existentes = [movimiento({ id: 'ya', importe: 45.3, fecha: '2026-11-02' })];
    // Comparamos.
    const coincidencias = buscarCoincidencias(filas, existentes, recurrentes, 'c1');
    // Estados: la primera compra es duplicada; el alquiler y la nómina se enlazan con sus fijos;
    // la segunda compra de 45,30 es nueva (la apuntada solo cuenta una vez).
    expect(filas.map((f) => coincidencias[f.id].estado)).toEqual(['duplicado', 'fijo', 'nuevo', 'fijo']);
    // El alquiler se enlaza con su fijo.
    expect(coincidencias[filas[1].id].recurrenteId).toBe('alquiler');
    // La nómina (50 € menos) se reconoce por el nombre.
    expect(coincidencias[filas[3].id].recurrenteId).toBe('sueldo');
  });

  // Fijos ya marcados ese mes no se enlazan otra vez.
  test('no enlaza un fijo que ya está marcado ese mes', () => {
    // El alquiler ya está pagado en noviembre (con otra fecha e importe para que no sea duplicado).
    const existentes = [movimiento({ id: 'pagado', importe: 700, fecha: '2026-11-20', recurrenteId: 'alquiler' })];
    // Comparamos.
    const coincidencias = buscarCoincidencias(filas, existentes, recurrentes, 'c1');
    // El alquiler del extracto queda como nuevo.
    expect(coincidencias[filas[1].id].estado).toBe('nuevo');
  });

  // Recibos que cambian cada mes: se enlazan por categoría sin quitarle el fijo a otra fila.
  test('enlaza por categoría e importe parecido en una segunda vuelta', () => {
    // Recibo de la luz (72,30, el fijo es de 85) y del móvil (45, igual que su fijo).
    const recibos = analizarExtracto(['12/11/2026 RECIBO IBERDROLA -72,30 900,00', '15/11/2026 RECIBO VODAFONE -45,00 855,00'], 2026).movimientos;
    // Fijos de suministros.
    const fijos: Recurrente[] = [
      { id: 'luz', tipo: 'gasto', nombre: 'Luz y gas', importe: 85, categoriaId: 'suministros', cuentaId: 'c1', diaDelMes: 10 },
      { id: 'movil', tipo: 'gasto', nombre: 'Internet y móvil', importe: 45, categoriaId: 'suministros', cuentaId: 'c1', diaDelMes: 15 },
    ];
    // Comparamos.
    const coincidencias = buscarCoincidencias(recibos, [], fijos, 'c1');
    // La luz se enlaza con su fijo y el móvil con el suyo.
    expect(recibos.map((f) => coincidencias[f.id].recurrenteId)).toEqual(['luz', 'movil']);
  });

  // Los movimientos creados no cambian saldos y llevan el fijo enlazado.
  test('crea los movimientos con su origen, su cuenta y su fijo', () => {
    // Comparamos sin nada apuntado.
    const coincidencias = buscarCoincidencias(filas, [], recurrentes, 'c1');
    // Contador para los ids.
    let contador = 0;
    // Creamos los movimientos.
    const creados = crearMovimientosImportados(filas, coincidencias, recurrentes, 'c1', () => `n${++contador}`);
    // Todos vienen del extracto y son de la cuenta c1.
    expect(creados.every((m) => m.origen === 'extracto' && m.cuentaId === 'c1')).toBe(true);
    // El alquiler queda enlazado con su fijo y con su categoría.
    expect([creados[1].recurrenteId, creados[1].categoriaId]).toEqual(['alquiler', 'vivienda']);
    // El concepto queda legible.
    expect(creados[0].nota).toBe('Mercadona');
  });
});

// Traspasos entre cuentas.
describe('traspasos', () => {
  // Pasar dinero a la cuenta de ahorro no es un gasto.
  test('marca los traspasos y no los cuenta como gastos', () => {
    // Un traspaso y una compra.
    const filas = analizarExtracto(['29/11/2026 TRANSFERENCIA A CUENTA AHORRO -400,00 600,00', '30/11/2026 ZARA -20,00 580,00'], 2026).movimientos;
    // Comparamos sin nada apuntado.
    const coincidencias = buscarCoincidencias(filas, [], [], null);
    // El primero es traspaso y el segundo, nuevo.
    expect(filas.map((f) => coincidencias[f.id].estado)).toEqual(['traspaso', 'nuevo']);
  });
});

// Pruebas de la limpieza del concepto.
describe('limpiarConcepto', () => {
  // Quita prefijos y números de tarjeta.
  test('quita prefijos y pasa las mayúsculas a título', () => {
    // Compra con tarjeta.
    expect(limpiarConcepto('COMPRA TARJ. 5402XXXXXXXX1234 MERCADONA VALENCIA')).toBe('Mercadona Valencia');
    // Texto normal: se queda igual.
    expect(limpiarConcepto('Cena con amigos')).toBe('Cena con amigos');
  });
});

// Conceptos que ocupan varias líneas en el PDF.
describe('conceptos en varias líneas', () => {
  // Los importes quedan en una línea aparte, entre las dos partes del concepto.
  test('junta la línea de la fecha con la de los importes y el resto del concepto', () => {
    // Así quedan las líneas cuando la celda del concepto tiene dos líneas y los importes van centrados.
    const lineas = [
      'Saldo anterior 1.100,40',
      '03/11/2026  03/11/2026  COMPRA TARJ. 5402XXXXXXXX1234',
      '-62,15  1.038,25',
      'MERCADONA VALENCIA',
      '04/11/2026  04/11/2026  RECIBO BASIC-FIT SPAIN  -35,00  1.003,25',
      'Página 1 de 1',
    ];
    // Analizamos.
    const { movimientos } = analizarExtracto(lineas, 2026);
    // Dos movimientos: la compra (con todo su concepto) y el gimnasio.
    expect(movimientos.map((m) => [m.fecha, m.importe, m.categoriaId])).toEqual([
      ['2026-11-03', 62.15, 'supermercado'],
      ['2026-11-04', 35, 'deporte'],
    ]);
    // El concepto incluye las dos partes.
    expect(limpiarConcepto(movimientos[0].concepto)).toBe('Mercadona Valencia');
  });
});

// Concepto arriba y abajo de la línea de la fecha.
describe('concepto alrededor de la fecha', () => {
  // La fecha y los importes van centrados entre las dos líneas del concepto.
  test('toma el concepto de las líneas de arriba y de abajo', () => {
    // Líneas tal como salen del PDF.
    const lineas = [
      'Fecha oper.  Fecha valor  Concepto  Importe  Saldo',
      '01/11/2026  01/11/2026  RECIBO ALQUILER PISO  -750,00  1.100,40',
      'COMPRA TARJ. 5402XXXXXXXX1234 MERCADONA',
      '03/11/2026  03/11/2026  -62,15  1.038,25',
      'VALENCIA',
      '04/11/2026  04/11/2026  RECIBO BASIC-FIT SPAIN  -35,00  1.003,25',
    ];
    // Analizamos.
    const { movimientos } = analizarExtracto(lineas, 2026);
    // Tres movimientos.
    expect(movimientos).toHaveLength(3);
    // La compra tiene su concepto completo.
    expect(limpiarConcepto(movimientos[1].concepto)).toBe('Mercadona Valencia');
  });
});

// Cuenta del extracto y su saldo.
describe('cuenta del extracto', () => {
  // Cuentas de prueba.
  const cuentas: Cuenta[] = [
    { id: 'bbva', nombre: 'Nómina', banco: 'BBVA', tipo: 'corriente', saldo: 1000, color: '#000000' },
    { id: 'ing', nombre: 'Ahorro', banco: 'ING', tipo: 'ahorro', saldo: 5000, color: '#000000', numeroExtracto: '4321' },
  ];

  // Número de cuenta.
  test('encuentra las últimas cifras del IBAN, aunque venga tapado', () => {
    // IBAN completo con espacios.
    expect(numeroDeCuenta(['Titular: Ana', 'IBAN ES91 2100 0418 4502 0005 1332'])).toBe('1332');
    // IBAN tapado con asteriscos.
    expect(numeroDeCuenta(['Cuenta ES12 **** **** **** **** 4321'])).toBe('4321');
    // IBAN seguido de más texto en la misma línea.
    expect(numeroDeCuenta(['Cuenta ES12 3456 7890 1234 5678 9012 · Del 01/11/2026 al 30/11/2026'])).toBe('9012');
    expect(numeroDeCuenta(['IBAN ES12 3456 7890 1234 5678 9012 PARA RECIBOS'])).toBe('9012');
    // Sin IBAN.
    expect(numeroDeCuenta(['01/11/2026 COMPRA 5402XXXXXXXX1234 -20,00'])).toBeNull();
  });

  // Reconocer la cuenta.
  test('reconoce la cuenta por el número o por el banco', () => {
    // Por el número guardado de un extracto anterior.
    expect(reconocerCuenta(['ES12 **** **** **** **** 4321'], '4321', cuentas)).toEqual({ cuentaId: 'ing', motivo: 'numero' });
    // Por el nombre del banco.
    expect(reconocerCuenta(['BBVA · Extracto de movimientos'], null, cuentas)).toEqual({ cuentaId: 'bbva', motivo: 'banco' });
    // "ing" dentro de otra palabra no cuenta.
    expect(reconocerCuenta(['Shopping center'], null, cuentas)).toBeNull();
  });

  // Saldo con el saldo final del extracto.
  test('pone el saldo del banco más lo apuntado después del extracto', () => {
    // Un gasto de 50 € apuntado en la app después del extracto.
    const despues = [movimiento({ id: 'luego', importe: 50, fecha: '2026-12-02', cuentaId: 'bbva' })];
    // Saldo final del extracto: 2.000 € a 30 de noviembre.
    expect(saldoTrasImportar(cuentas[0], 2000, '2026-11-30', [], despues, '2026-12-03')).toEqual({ saldo: 1950, motivo: 'extracto' });
  });

  // Saldo sin saldo final.
  test('sin saldo final suma los ingresos y resta los gastos añadidos', () => {
    // Un ingreso de 300 € y un gasto de 100 €.
    const nuevos = [
      movimiento({ id: 'n1', tipo: 'ingreso', importe: 300, fecha: '2026-11-20', cuentaId: 'bbva' }),
      movimiento({ id: 'n2', importe: 100, fecha: '2026-11-21', cuentaId: 'bbva' }),
    ];
    // 1.000 + 300 − 100.
    expect(saldoTrasImportar(cuentas[0], null, '2026-11-21', nuevos, [], '2026-12-01')).toEqual({ saldo: 1200, motivo: 'movimientos' });
  });

  // Extracto antiguo.
  test('no toca el saldo con un extracto antiguo', () => {
    // Extracto de marzo importado en diciembre.
    expect(saldoTrasImportar(cuentas[0], 2000, '2026-03-31', [], [], '2026-12-01')).toEqual({ saldo: 1000, motivo: 'antiguo' });
    // Extracto anterior al último importado en esa cuenta.
    expect(saldoTrasImportar({ ...cuentas[0], extractoHasta: '2026-11-30' }, 2000, '2026-11-15', [], [], '2026-12-01').motivo).toBe('antiguo');
  });
});

// Traspasos reconocidos por el IBAN de tus cuentas.
describe('traspasos por IBAN', () => {
  // Tus cuentas: la nómina (la del extracto) y la de ahorro con su IBAN.
  const cuentas: Cuenta[] = [
    { id: 'nomina', nombre: 'Nómina', banco: '', tipo: 'corriente', saldo: 0, color: '#000000' },
    { id: 'ahorro', nombre: 'Ahorro', banco: '', tipo: 'ahorro', saldo: 0, color: '#000000', iban: 'ES9121000418450200051332' },
  ];

  // A tu cuenta de ahorro: traspaso.
  test('es traspaso si el concepto lleva el IBAN de otra cuenta tuya', () => {
    // IBAN completo y tapado.
    expect(traspasoPorIban('TRANSFERENCIA A ES91 2100 0418 4502 0005 1332', cuentas, 'nomina')).toBe(true);
    expect(traspasoPorIban('TRANSF. A ES91 **** **** **** **** 1332', cuentas, 'nomina')).toBe(true);
  });

  // A otra persona: no es traspaso aunque diga "transferencia a cuenta".
  test('no es traspaso si el IBAN es de otra persona', () => {
    expect(traspasoPorIban('TRANSFERENCIA A CUENTA ES76 0081 **** **** **** 5555 ALQUILER', cuentas, 'nomina')).toBe(false);
    // Y la comparación completa lo deja como gasto normal.
    const filas = analizarExtracto(['10/11/2026 TRANSFERENCIA A CUENTA ES76 0081 **** **** **** 5555 -300,00 700,00'], 2026).movimientos;
    expect(buscarCoincidencias(filas, [], [], 'nomina', cuentas)[filas[0].id].estado).toBe('nuevo');
  });

  // Sin IBAN en el concepto: se decide por las palabras.
  test('sin IBAN en el concepto no se puede saber', () => {
    expect(traspasoPorIban('TRASPASO A HUCHA', cuentas, 'nomina')).toBeNull();
  });
});

// Topes del lector de PDF.
describe('PDF demasiado largo', () => { // Topes.
  it('corta por páginas, líneas o trozos de una página, solo al pasarse', () => { // Los tres topes.
    expect(demasiadoLargo({ paginas: 300, lineas: 50_000, trozos: 50_000 })).toBe(false); // Justo en el tope.
    expect(demasiadoLargo({ paginas: 301 })).toBe(true); // Páginas.
    expect(demasiadoLargo({ lineas: 50_001 })).toBe(true); // Líneas.
    expect(demasiadoLargo({ trozos: 50_001 })).toBe(true); // Trozos.
  });
});

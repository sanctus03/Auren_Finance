// Pruebas automáticas de la lectura del informe de Morningstar. Todos los textos son inventados.

// Funciones a probar.
import { esInformeCartera, leerInformeCartera } from './informeMorningstar';

// Cabecera de cada página de la tabla.
const CABECERA = [
  'Informe a 5 Ene 2027', // Fecha.
  'Posiciones de Cartera', // Título.
  'Posiciones de Cartera', // Repetido.
  'Nombre  Tipo  Fecha de  Rating  1 año  3 Años  5 Años  Gastos Peso (%)', // Columnas.
  'cartera  Morningstar™  Anualizado Anualizado Corrientes', // Segunda línea de columnas.
];
// Pie de cada página.
const PIE = '© 2027 Morningstar Network S.L. Todos los derechos reservados. La información 1 2 3';

// Informe inventado de una página.
const informe = (...filas: string[]) => [...CABECERA, ...filas, PIE];

// Tabla completa.
describe('tabla «Posiciones de Cartera»', () => {
  it('lee nombre, tipo, peso, fecha y gastos', () => {
    // Tres filas.
    const leido = leerInformeCartera(informe(
      'Fidelity MSCI World Index EUR P Acc  Fondo  30 nov. 2026 QQQQ  14,93  -  -  0,12  60,50', // Fondo.
      'Miscellaneous  Otros  -  -  -  -  -  -  10,00', // Sin identificar.
      'Vanguard € Govt Bd Idx € Acc  Fondo  31 oct. 2026 -  -1,10  2,05  -3,30  0,12  29,50', // Bonos.
    ));
    // Todo lo leído.
    expect(leido).toEqual({
      fecha: '2027-01-05', // Fecha del informe.
      posiciones: [
        { nombre: 'Fidelity MSCI World Index EUR P Acc', tipo: 'fondo', peso: 60.5, fechaCartera: '2026-11-30', gastos: 0.12 }, // Fondo.
        { nombre: 'Miscellaneous', tipo: 'otro', peso: 10, fechaCartera: null, gastos: null }, // Otros.
        { nombre: 'Vanguard € Govt Bd Idx € Acc', tipo: 'fondo', peso: 29.5, fechaCartera: '2026-10-31', gastos: 0.12 }, // Bonos.
      ],
      sumaPesos: 100, // Suma.
    });
  });

  it('entiende varias páginas, tipos, meses en inglés y nombres raros', () => {
    // Dos páginas.
    const leido = leerInformeCartera([
      ...informe('Fondo Inventado (Clase A+) U.S. 500  Fondo  28 Dec 2026  ★★★  1,00  -  -  1,05  40,00'), // Nombre con «Fondo».
      'Otra sección que no es la tabla  Fondo  28 Dec 2026  99,00', // Fuera de la tabla: se ignora.
      ...informe(
        'Inventado Core UCITS ETF  ETF  1 sept 2026QQ  1,00  -  -  0,20  30,00', // ETF con el rating pegado.
        'Empresa Inventada SA  Acción  -  -  -  -  -  -  20,00', // Acción.
        'Fondo Inventado de Nombre Largo Fondo 30 abr. 2026 - - - - 0,50 10,00', // Columnas con un solo espacio.
      ),
    ]);
    // Nombre, tipo, peso y fecha.
    expect(leido?.posiciones.map((p) => [p.nombre, p.tipo, p.peso, p.fechaCartera])).toEqual([
      ['Fondo Inventado (Clase A+) U.S. 500', 'fondo', 40, '2026-12-28'], // Primera página.
      ['Inventado Core UCITS ETF', 'etf', 30, '2026-09-01'], // ETF.
      ['Empresa Inventada SA', 'accion', 20, null], // Acción.
      ['Fondo Inventado de Nombre Largo', 'fondo', 10, '2026-04-30'], // Nombre largo.
    ]);
    // Suma.
    expect(leido?.sumaPesos).toBe(100);
  });

  it('une las filas repetidas', () => {
    // La misma dos veces.
    const leido = leerInformeCartera(informe('Alfa Index  Fondo  -  -  10,10', 'Alfa Index  Fondo  -  -  20,20'));
    // Una sola con la suma.
    expect(leido?.posiciones).toHaveLength(1);
    // Pesos sumados.
    expect(leido?.sumaPesos).toBe(30.3);
  });
});

// Tabla de respaldo.
describe('tabla «10 mayores posiciones»', () => {
  it('se usa si no está la completa, ignorando la tabla de la derecha', () => {
    // Informe sin la tabla completa.
    const leido = leerInformeCartera([
      'Informe a 2 Mar. 2027', // Fecha.
      'Morningstar X-Ray de Cartera', // Título.
      '10 mayores posiciones  Sectores', // Dos tablas juntas.
      'Nombre  Peso (%)  Sector  %', // Columnas.
      '1 Alfa World Index  22,40  -  -  Tecnología  20,00', // Con la otra tabla pegada.
      '2', // Número solo.
      'Beta Bond Index  15,00  -  -  Salud  10,00', // Nombre en la siguiente.
      '3 Gamma S&P 500 Index  12,60', // Cifras en el nombre.
      '2027 es un año cualquiera  5,00', // No es la fila que toca.
      PIE, // Fin.
    ]);
    // Las tres filas.
    expect(leido?.posiciones.map((p) => [p.nombre, p.peso, p.tipo])).toEqual([
      ['Alfa World Index', 22.4, 'otro'], // Primera.
      ['Beta Bond Index', 15, 'otro'], // Segunda.
      ['Gamma S&P 500 Index', 12.6, 'otro'], // Tercera.
    ]);
    // Suma y fecha.
    expect([leido?.sumaPesos, leido?.fecha]).toEqual([50, '2027-03-02']);
  });
});

// Documentos que no valen.
describe('otros documentos', () => {
  it('devuelve null si no es un informe de cartera o no hay posiciones', () => {
    // Un extracto del banco.
    expect(leerInformeCartera(['Extracto de cuenta', '01/01/2027  Compra  -10,00'])).toBeNull();
    // No se reconoce como informe.
    expect(esInformeCartera(['Posiciones de Cartera'])).toBe(false);
    // Informe sin ninguna fila legible.
    expect(leerInformeCartera(informe())).toBeNull();
  });
});

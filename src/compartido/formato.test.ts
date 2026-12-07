// Pruebas automáticas de las funciones de formato (se ejecutan con "npm test").

// Importamos las funciones que vamos a probar.
import {
  abreviarImporte,
  agruparMiles,
  ESPACIO_FIJO,
  formatearCompacto,
  formatearMoneda,
  formatearPorcentaje,
  numeroATexto,
  parsearImporte,
  porcentajeATexto,
  redondear,
} from './formato';

// Grupo de pruebas de parsearImporte: comprobamos que entiende lo que escribe el usuario.
describe('parsearImporte', () => {
  // Formatos con coma decimal (español).
  it('entiende importes con coma decimal', () => {
    expect(parsearImporte('12,50')).toBe(12.5); // Coma decimal.
    expect(parsearImporte('1.234,56')).toBe(1234.56); // Punto de miles y coma decimal.
    expect(parsearImporte('0,99')).toBe(0.99); // Céntimos.
  });

  // Formatos con punto decimal (inglés).
  it('entiende importes con punto decimal', () => {
    expect(parsearImporte('12.5')).toBe(12.5); // Punto decimal.
    expect(parsearImporte('1,234.56')).toBe(1234.56); // Coma de miles y punto decimal.
  });

  // Puntos de miles sin decimales.
  it('trata "1.500" como mil quinientos', () => {
    expect(parsearImporte('1.500')).toBe(1500); // Un punto con 3 cifras detrás = miles.
    expect(parsearImporte('1.000.000')).toBe(1000000); // Varios puntos = miles.
  });

  // Espacios y símbolos de moneda.
  it('ignora espacios y símbolos de moneda', () => {
    expect(parsearImporte(' 25 € ')).toBe(25); // Espacios y euro.
    expect(parsearImporte('$40')).toBe(40); // Dólar.
  });

  // Textos que no son importes.
  it('devuelve null si el texto no es un importe', () => {
    expect(parsearImporte('')).toBeNull(); // Vacío.
    expect(parsearImporte('abc')).toBeNull(); // Letras.
    expect(parsearImporte('12,345')).toBeNull(); // Tres decimales no tiene sentido en dinero.
  });
});

// Pruebas del redondeo a céntimos.
describe('redondear', () => {
  // El clásico problema de los decimales en informática.
  it('evita errores de decimales', () => {
    expect(redondear(0.1 + 0.2)).toBe(0.3); // 0,1 + 0,2 debe dar 0,3 exacto.
  });
});

// Pruebas del formato de porcentaje.
describe('formatearPorcentaje', () => {
  // Convierte proporciones en porcentajes redondeados.
  it('muestra proporciones como porcentaje', () => {
    expect(formatearPorcentaje(0.456)).toBe(`46${ESPACIO_FIJO}%`); // Redondea al entero.
    expect(formatearPorcentaje(1)).toBe(`100${ESPACIO_FIJO}%`); // Completo.
  });
});

// Pruebas del formato de números, porcentajes y cifras abreviadas.
describe('numeroATexto, porcentajeATexto y formatearCompacto', () => {
  // Coma decimal y como mucho 2 decimales.
  it('muestra números y porcentajes con coma decimal', () => {
    expect(numeroATexto(12.8205)).toBe('12,82'); // Redondea a 2 decimales.
    expect(numeroATexto(15)).toBe('15'); // Sin decimales sobrantes.
    expect(porcentajeATexto(12.5)).toBe(`12,5${ESPACIO_FIJO}%`); // Porcentaje.
  });
  // Cifras abreviadas para los ejes.
  it('abrevia los importes grandes', () => {
    expect(formatearCompacto(950, 'EUR')).toBe(`950${ESPACIO_FIJO}€`); // Menos de mil.
    expect(formatearCompacto(10500, 'EUR')).toBe(`10,5${ESPACIO_FIJO}mil${ESPACIO_FIJO}€`); // Miles.
    expect(formatearCompacto(2300000, 'EUR')).toBe(`2,3${ESPACIO_FIJO}M€`); // Millones.
  });
});

// Pruebas del formato de dinero (1.7.5: miles siempre separados y formateador reutilizado).
describe('formatearMoneda', () => {
  // Los números de 4 cifras también llevan el punto de los miles, como los de 5 o más.
  it('separa siempre los miles con punto', () => {
    expect(formatearMoneda(8000, 'EUR')).toBe(`8.000,00${ESPACIO_FIJO}€`); // 4 cifras.
    expect(formatearMoneda(10000, 'EUR')).toBe(`10.000,00${ESPACIO_FIJO}€`); // 5 cifras.
    expect(formatearMoneda(1234567.891, 'EUR')).toBe(`1.234.567,89${ESPACIO_FIJO}€`); // Millones y redondeo.
    expect(formatearMoneda(999.5, 'EUR')).toBe(`999,50${ESPACIO_FIJO}€`); // Menos de mil: sin punto.
  });
  // Los negativos conservan su signo y sus miles.
  it('formatea los negativos', () => {
    expect(formatearMoneda(-2450.3, 'EUR')).toBe(`-2.450,30${ESPACIO_FIJO}€`); // Gasto.
  });
  // El resultado es el mismo al llamarla muchas veces (usa el formateador guardado).
  it('da lo mismo con el formateador reutilizado', () => {
    expect(formatearMoneda(1500, 'USD')).toBe(formatearMoneda(1500, 'USD')); // Dos llamadas, mismo texto.
  });
});

// Pruebas del agrupador de miles.
describe('agruparMiles', () => {
  // Solo toca la parte entera (la de antes de la coma).
  it('pone los puntos solo en la parte entera', () => {
    expect(agruparMiles('8000,00 EUR')).toBe('8.000,00 EUR'); // Con el código de la moneda.
    expect(agruparMiles('12,50 €')).toBe('12,50 €'); // Nada que agrupar.
  });
});

// Pruebas de la cifra muy corta del calendario (antes vivía dentro de la pantalla, sin pruebas).
describe('abreviarImporte', () => {
  // Por debajo de mil, entero; desde mil, en miles con un decimal como mucho.
  it('abrevia como en las casillas del calendario', () => {
    expect(abreviarImporte(45.2)).toBe('45'); // Sin decimales.
    expect(abreviarImporte(999)).toBe('999'); // Justo debajo de mil.
    expect(abreviarImporte(1000)).toBe('1k'); // Sin ",0".
    expect(abreviarImporte(1234)).toBe('1,2k'); // Un decimal.
    expect(abreviarImporte(12000)).toBe('12k'); // Miles redondos.
  });
});

// porcentajeATexto con menos decimales (lo usa el asistente).
describe('porcentajeATexto con decimales', () => {
  // Con 0 o 1 decimal.
  it('respeta los decimales pedidos', () => {
    expect(porcentajeATexto(19.8, 0)).toBe(`20${ESPACIO_FIJO}%`); // Sin decimales.
    expect(porcentajeATexto(2.27, 1)).toBe(`2,3${ESPACIO_FIJO}%`); // Un decimal.
  });
});

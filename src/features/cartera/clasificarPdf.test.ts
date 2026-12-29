// Pruebas de qué clase de PDF se ha elegido (clasificarPdf.ts). Todos los textos son inventados.

// Lo que se prueba.
import { clasificarPdf } from './clasificarPdf';

// Casos: descripción, líneas y clase esperada.
const CASOS: [string, string[], string][] = [
  ['un informe con posiciones', ['Morningstar', '10 mayores posiciones', '1 Fondo Inventado 60,00'], 'informe'],
  ['un informe sin filas legibles', ['Morningstar', 'Posiciones de Cartera', 'sin filas'], 'informe-vacio'],
  ['un extracto del banco', ['Extracto de cuenta', '05/01/2027 Compra inventada -12,50 100,00'], 'extracto'],
  ['cualquier otro documento', ['Una carta cualquiera'], 'otro'],
  ['un documento vacío', [], 'otro'],
];

describe('clasificarPdf', () => {
  it.each(CASOS)('%s', (_caso, lineas, clase) => {
    // La clase que toca.
    expect(clasificarPdf(lineas, 2027).clase).toBe(clase);
  });

  it('devuelve las posiciones del informe', () => {
    // Informe de una fila.
    const resultado = clasificarPdf(CASOS[0][1], 2027);
    // Con su nombre y su peso.
    expect(resultado.clase === 'informe' && resultado.informe.posiciones).toMatchObject([{ nombre: 'Fondo Inventado', peso: 60 }]);
  });
});

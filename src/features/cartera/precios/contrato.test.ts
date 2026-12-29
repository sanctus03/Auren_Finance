// Pruebas del contrato de precios: las reglas y que las listas de la app no se separen de él.

// Monedas de la app.
import { MONEDAS } from '@/compartido/formato';

// Tipos de la app.
import { TIPOS_POSICION } from '../tipos';
// Lo que se prueba.
import { esClave, esIsin, esSimbolo, MONEDAS_ADMITIDAS, TIPOS_ADMITIDOS, tieneFormaIsin } from './contrato';

describe('contrato de precios', () => {
  it('las monedas y los tipos de la app son los del contrato', () => {
    // Mismas monedas (en cualquier orden).
    expect(MONEDAS.map((m) => m.codigo).sort()).toEqual([...MONEDAS_ADMITIDAS].sort());
    // Mismos tipos.
    expect(TIPOS_POSICION.map((tipo) => tipo.valor).sort()).toEqual([...TIPOS_ADMITIDOS].sort());
  });

  it.each([
    // Texto, ¿ISIN?, ¿símbolo?
    ['US0378331005', true, true], // ISIN bueno.
    ['US0378331006', false, true], // Dígito de control mal: aún vale como símbolo.
    ['SAN.MC', false, true], // Acción.
    ['BTC-EUR', false, true], // Cripto.
    ['EURUSD=X', false, true], // Divisa.
    ['^IBEX', false, false], // No empieza por letra o número.
    ['<X>', false, false], // Caracteres que no se admiten.
    ['san.mc', false, false], // Minúsculas: hay que limpiarlo antes.
    ['A'.repeat(21), false, false], // Demasiado largo.
    ['', false, false], // Vacío.
  ])('%s', (texto, isin, simbolo) => {
    // Cada regla.
    expect([esIsin(texto), esSimbolo(texto), esClave(texto)]).toEqual([isin, simbolo, isin || simbolo]);
  });

  it('distingue la forma del ISIN de su dígito de control', () => {
    // Forma correcta, control incorrecto.
    expect([tieneFormaIsin('US0378331006'), esIsin('US0378331006')]).toEqual([true, false]);
  });
});

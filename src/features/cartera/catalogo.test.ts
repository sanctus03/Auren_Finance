// Pruebas automáticas del catálogo de fondos.

// Comprobación del ISIN.
import { esIsinValido } from './calculos';
// Catálogo.
import { CATALOGO_FONDOS, isinPorNombre, normalizarNombre } from './catalogo';

// El catálogo.
describe('catálogo de fondos', () => {
  it('todos los ISIN son válidos', () => {
    // Los que fallen.
    expect(CATALOGO_FONDOS.filter((f) => !esIsinValido(f.isin))).toEqual([]);
  });

  it('no repite nombres ni ISIN', () => {
    // Nombres reducidos distintos.
    expect(new Set(CATALOGO_FONDOS.map((f) => normalizarNombre(f.nombre))).size).toBe(CATALOGO_FONDOS.length);
    // ISIN distintos.
    expect(new Set(CATALOGO_FONDOS.map((f) => f.isin)).size).toBe(CATALOGO_FONDOS.length);
  });

  it('solo reconoce el nombre exacto, sin contar mayúsculas, signos ni espacios', () => {
    // Un fondo del catálogo, escrito de otra forma.
    const [fondo] = CATALOGO_FONDOS;
    // Se reconoce.
    expect(isinPorNombre(`  ${fondo.nombre.toUpperCase()}. `)).toBe(fondo.isin);
    // Uno parecido, no.
    expect(isinPorNombre(`${fondo.nombre} H`)).toBeUndefined();
    // Uno cualquiera, tampoco.
    expect(isinPorNombre('Fondo inventado')).toBeUndefined();
  });
});

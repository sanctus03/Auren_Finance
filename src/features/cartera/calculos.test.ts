// Pruebas automáticas de los cálculos de la cartera (calculos.ts). Todos los datos son inventados.

// Tipo de las cuentas.
import type { Cuenta } from '@/features/cuentas/tipos';

// Funciones a probar.
import {
  clavePrecio, cuentasValoradas, esIsinValido, fechaPrecios, fijarParticipaciones, gananciaCartera, gananciaPosicion,
  normalizarIsin, posicionesDeCuenta, repartoCartera, resumirCartera, valorCartera, valorPosicion, variacionDia,
} from './calculos';
// Tipos.
import type { Posicion, PrecioMercado, Precios } from './tipos';

// Posición inventada, con los cambios indicados.
const posicion = (cambios: Partial<Posicion> = {}): Posicion => ({ id: 'p1', cuentaId: 'c1', nombre: 'Fondo inventado', tipo: 'fondo', isin: 'XX0000000001', participaciones: 10, valorReferencia: 900, fechaReferencia: '2026-12-01', ...cambios });
// Precio inventado, con los cambios indicados.
const precio = (clave: string, valor: number, cambios: Partial<PrecioMercado> = {}): PrecioMercado => ({ clave, precio: valor, moneda: 'EUR', precioOriginal: valor, monedaOriginal: 'EUR', fecha: '2026-12-20', cambioDia: null, fuente: 'yahoo', ...cambios });
// Dos precios inventados.
const PRECIOS: Precios = { XX0000000001: precio('XX0000000001', 100, { cambioDia: 25 }), 'AAA.MC': precio('AAA.MC', 3, { fecha: '2026-12-18' }) };
// Acción inventada.
const accion = posicion({ id: 'p2', nombre: 'Empresa inventada', tipo: 'accion', isin: undefined, simbolo: 'AAA.MC', participaciones: 100, valorReferencia: 250 });
// Cuenta inventada.
const cuenta = (id: string, saldo: number): Cuenta => ({ id, nombre: id, banco: '', tipo: 'inversion', saldo, color: '#000000' });

// Qué clave usa cada posición.
describe('clavePrecio', () => {
  it('fondos por ISIN; el resto por símbolo y, si no, ISIN; sin nada, ninguna', () => {
    // Fondo con las dos cosas: el ISIN.
    expect(clavePrecio({ tipo: 'fondo', isin: 'I', simbolo: 'S' })).toBe('I');
    // ETF con las dos: el símbolo.
    expect(clavePrecio({ tipo: 'etf', isin: 'I', simbolo: 'S' })).toBe('S');
    // Sin símbolo: el ISIN.
    expect(clavePrecio({ tipo: 'accion', isin: 'I' })).toBe('I');
    // Sin nada.
    expect(clavePrecio({ tipo: 'otro' })).toBeNull();
  });
});

// Valores.
describe('valor', () => {
  it('a precio de mercado, o el último conocido si falta algo o la moneda es otra', () => {
    // Con precio.
    expect(valorPosicion(posicion(), PRECIOS, 'EUR')).toBe(1000);
    // Sin participaciones.
    expect(valorPosicion(posicion({ participaciones: null }), PRECIOS, 'EUR')).toBe(900);
    // Precio en otra moneda.
    expect(valorPosicion(posicion(), PRECIOS, 'USD')).toBe(900);
    // Suma de la cartera.
    expect(valorCartera([posicion(), accion], PRECIOS, 'EUR')).toBe(1300);
    // Solo las de la cuenta.
    expect(posicionesDeCuenta([posicion(), posicion({ id: 'x', cuentaId: 'c2' })], 'c2').map((p) => p.id)).toEqual(['x']);
  });

  it('suma la cartera al efectivo sin tocar las cuentas sin posiciones', () => {
    // Dos cuentas.
    const cuentas = [cuenta('c1', 0.1), cuenta('c2', 50)];
    // Valoradas.
    const valoradas = cuentasValoradas(cuentas, [posicion()], PRECIOS, 'EUR');
    // La primera suma su cartera.
    expect(valoradas[0].saldo).toBe(1000.1);
    // La segunda es el mismo objeto.
    expect(valoradas[1]).toBe(cuentas[1]);
    // La original no cambia.
    expect(cuentas[0].saldo).toBe(0.1);
    // Sin carteras, la misma lista.
    expect(cuentasValoradas(cuentas, [], PRECIOS, 'EUR')).toBe(cuentas);
  });
});

// Cambio del día, ganancia y reparto.
describe('resúmenes', () => {
  it('calcula el cambio del último día solo con las posiciones que lo traen', () => {
    // Sube un 25 %: de 800 a 1000 (la acción no trae cambio).
    expect(variacionDia([posicion(), accion], PRECIOS, 'EUR')).toEqual({ importe: 200, porcentaje: 25 });
    // Ninguna lo trae.
    expect(variacionDia([accion], PRECIOS, 'EUR')).toBeNull();
  });

  it('calcula la ganancia de lo que tiene precio de compra', () => {
    // Comprado a 80.
    expect(gananciaPosicion(posicion({ precioCompra: 80 }), PRECIOS, 'EUR')).toEqual({ invertido: 800, ganancia: 200, porcentaje: 25 });
    // Sin precio de compra o sin participaciones.
    expect(gananciaPosicion(posicion(), PRECIOS, 'EUR')).toBeNull();
    // Sin participaciones.
    expect(gananciaPosicion(posicion({ precioCompra: 80, participaciones: null }), PRECIOS, 'EUR')).toBeNull();
    // La cartera suma solo lo que se puede calcular (acción comprada a 4: pierde 100).
    expect(gananciaCartera([posicion({ precioCompra: 80 }), { ...accion, precioCompra: 4 }, posicion({ id: 'p3' })], PRECIOS, 'EUR')).toEqual({ invertido: 1200, ganancia: 100, porcentaje: 8.33 });
    // Nada que calcular.
    expect(gananciaCartera([accion], PRECIOS, 'EUR')).toBeNull();
  });

  it('reparte de mayor a menor y da las fechas de los precios', () => {
    // Primero la grande.
    expect(repartoCartera([accion, posicion()], PRECIOS, 'EUR')).toEqual([
      { id: 'p1', nombre: 'Fondo inventado', valor: 1000, porcentaje: 76.92 }, // Fondo.
      { id: 'p2', nombre: 'Empresa inventada', valor: 300, porcentaje: 23.08 }, // Acción.
    ]);
    // La más antigua y la más reciente.
    expect(fechaPrecios([posicion(), accion], PRECIOS, 'EUR')).toEqual({ antigua: '2026-12-18', reciente: '2026-12-20' });
    // Sin precios usados.
    expect(fechaPrecios([posicion({ participaciones: null })], PRECIOS, 'EUR')).toBeNull();
  });
});

// Participaciones que se fijan al llegar el precio.
describe('fijarParticipaciones', () => {
  it('calcula las que faltan y las marca como estimadas', () => {
    // Sin participaciones.
    const fijada = fijarParticipaciones([posicion({ participaciones: null, valorReferencia: 100 })], { XX0000000001: precio('XX0000000001', 3) }, 'EUR');
    // 8 decimales.
    expect(fijada[0]).toMatchObject({ participaciones: 33.33333333, estimadas: true });
  });

  it('devuelve la misma lista si no cambia nada', () => {
    // Una que ya las tiene, una sin precio y una sin mercado.
    const lista = [posicion(), posicion({ id: 'p2', isin: 'XX0000000002', participaciones: null }), posicion({ id: 'p3', isin: undefined, participaciones: null })];
    // Igual.
    expect(fijarParticipaciones(lista, PRECIOS, 'EUR')).toBe(lista);
  });
});

// Códigos ISIN.
describe('ISIN', () => {
  it('comprueba el dígito de control', () => {
    // Códigos reales de empresas conocidas, con separadores y minúsculas.
    expect(esIsinValido('us 0378331005')).toBe(true);
    // Otro.
    expect(esIsinValido('ES0144580Y14')).toBe(true);
    // Una cifra cambiada.
    expect(esIsinValido('US0378331006')).toBe(false);
    // Corto.
    expect(esIsinValido('US03783310')).toBe(false);
    // Limpieza.
    expect(normalizarIsin(' us-0378.331005 ')).toBe('US0378331005');
  });
});

// Todo lo que enseña una cartera, de una vez.
describe('resumirCartera', () => {
  // Precio inventado con su cambio del día.
  const precios = { US0378331005: { clave: 'US0378331005', precio: 20, moneda: 'EUR' as const, precioOriginal: 20, monedaOriginal: 'EUR', fecha: '2027-01-04', cambioDia: 25, fuente: 'yahoo' } };
  // Una con mercado y participaciones, otra esperándolas y otra de valor fijo.
  const posiciones = [
    { id: 'fija', cuentaId: 'c', nombre: 'Fija', tipo: 'otro' as const, participaciones: null, valorReferencia: 50, fechaReferencia: '2027-01-01' },
    { id: 'viva', cuentaId: 'c', nombre: 'Viva', tipo: 'accion' as const, isin: 'US0378331005', participaciones: 10, precioCompra: 15, valorReferencia: 1, fechaReferencia: '2027-01-01' },
    { id: 'espera', cuentaId: 'c', nombre: 'Espera', tipo: 'accion' as const, isin: 'US0378331005', participaciones: null, valorReferencia: 30, fechaReferencia: '2027-01-01' },
  ];

  it('da el total, los cambios, las fechas y una línea por posición', () => {
    // Resumen.
    const resumen = resumirCartera(posiciones, precios, 'EUR');
    // Cifras de conjunto.
    expect(resumen).toMatchObject({ valor: 280, ultimoDia: { importe: 40, porcentaje: 25 }, ganancia: { ganancia: 50 }, fechasPrecios: { antigua: '2027-01-04', reciente: '2027-01-04' }, claves: ['US0378331005', 'US0378331005'] });
    // De mayor a menor; el cambio solo si el precio se está usando.
    expect(resumen.lineas.map((l) => [l.id, l.valor, l.clave, l.cambioDia])).toEqual([['viva', 200, 'US0378331005', 25], ['fija', 50, null, null], ['espera', 30, 'US0378331005', null]]);
  });

  it('vacía no inventa nada', () => {
    // Sin posiciones.
    expect(resumirCartera([], precios, 'EUR')).toEqual({ valor: 0, ultimoDia: null, ganancia: null, fechasPrecios: null, lineas: [], claves: [] });
  });
});

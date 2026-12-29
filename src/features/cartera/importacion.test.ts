// Pruebas automáticas de la importación del informe (importacion.ts). Todos los datos son inventados.

// Catálogo (para probar el reconocimiento por nombre).
import { CATALOGO_FONDOS } from './catalogo';
// Función a probar.
import { nombreVisible, prepararImportacionCartera, type EntradaImportacion } from './importacion';
// Informe.
import type { PosicionInforme } from './informeMorningstar';
// Tipos.
import type { Posicion, PrecioMercado } from './tipos';

// Un fondo cualquiera del catálogo.
const CONOCIDO = CATALOGO_FONDOS[0];
// Fila inventada del informe.
const fila = (nombre: string, peso: number, tipo: PosicionInforme['tipo'] = 'fondo'): PosicionInforme => ({ nombre, tipo, peso, fechaCartera: null, gastos: null });
// Precio inventado.
const precio = (clave: string, valor: number): PrecioMercado => ({ clave, precio: valor, moneda: 'EUR', precioOriginal: valor, monedaOriginal: 'EUR', fecha: '2027-01-04', cambioDia: null, fuente: 'quefondos' });

// Entrada con las filas indicadas.
function entrada(filas: PosicionInforme[], cambios: Partial<EntradaImportacion> = {}): EntradaImportacion {
  // Contador de ids.
  let n = 0;
  // Valores por defecto y cambios encima.
  return {
    informe: { fecha: '2027-01-05', posiciones: filas, sumaPesos: filas.reduce((s, f) => s + f.peso, 0) }, // Informe.
    valorTotal: 1000, // Total.
    cuentaId: 'c1', // Cuenta.
    actuales: [], // Sin posiciones previas.
    isines: {}, // Sin elecciones.
    precios: {}, // Sin precios.
    moneda: 'EUR', // Euros.
    hoy: '2027-01-05', // Hoy.
    crearId: () => `n${++n}`, // Ids.
    ...cambios, // Cambios.
  };
}

// Reparto de importes.
describe('importes', () => {
  it('suman exactamente el total (el redondeo va a la mayor)', () => {
    // Tres partes que no salen exactas.
    const { posiciones } = prepararImportacionCartera(entrada([fila('A', 33.33), fila('B', 33.34), fila('C', 33.33)], { valorTotal: 100.01 }));
    // La suma cuadra al céntimo.
    expect(posiciones.reduce((s, p) => s + Math.round(p.valorReferencia * 100), 0)).toBe(10001);
    // La mayor se lleva el resto.
    expect(posiciones.map((p) => p.valorReferencia)).toEqual([33.33, 33.35, 33.33]);
  });
});

// Participaciones y mercado.
describe('participaciones', () => {
  it('con precio, estimadas; con clave sin precio, pendientes; sin clave, valor fijo', () => {
    // Fondo conocido, fondo con ISIN elegido pero sin precio y uno desconocido.
    const resultado = prepararImportacionCartera(entrada([fila(CONOCIDO.nombre, 60, 'otro'), fila('Elegido', 30), fila('Miscellaneous', 10, 'otro')], {
      isines: { Elegido: { isin: 'US0378331005' } }, // Elección del usuario.
      precios: { [CONOCIDO.isin]: precio(CONOCIDO.isin, 12) }, // Precio del conocido.
    }));
    // Con precio: participaciones estimadas (y es un fondo).
    expect(resultado.posiciones[0]).toMatchObject({ isin: CONOCIDO.isin, tipo: 'fondo', participaciones: 50, estimadas: true, valorReferencia: 600 });
    // Sin precio: pendientes.
    expect(resultado.posiciones[1]).toMatchObject({ isin: 'US0378331005', participaciones: null });
    // Sin mercado.
    expect(resultado.posiciones[2].isin).toBeUndefined();
    // Recuentos.
    expect(resultado).toMatchObject({ nuevas: 3, cambiadas: 0, quitadas: 0, sinMercado: 1 });
  });
});

// Volver a importar.
describe('posiciones que ya había', () => {
  // Las de antes.
  const antes: Posicion[] = [
    { id: 'v1', cuentaId: 'c1', nombre: 'Mi nombre', tipo: 'etf', isin: CONOCIDO.isin, simbolo: 'AAA.DE', participaciones: 1, valorReferencia: 10, fechaReferencia: '2026-01-01', precioCompra: 8 }, // Por ISIN.
    { id: 'v2', cuentaId: 'c1', nombre: 'fondo béta', tipo: 'fondo', participaciones: null, valorReferencia: 400, fechaReferencia: '2026-01-01' }, // Por nombre.
    { id: 'v3', cuentaId: 'c1', nombre: 'Vendido', tipo: 'fondo', participaciones: null, valorReferencia: 1, fechaReferencia: '2026-01-01' }, // Ya no viene.
    { id: 'v4', cuentaId: 'otra', nombre: 'Fondo Beta', tipo: 'fondo', participaciones: null, valorReferencia: 1, fechaReferencia: '2026-01-01' }, // De otra cuenta.
  ];

  it('conserva id, identificación, tipo y precio de compra, y cuenta los cambios', () => {
    // Importación.
    const resultado = prepararImportacionCartera(entrada([fila(CONOCIDO.nombre, 60), fila('Fondo Beta', 40)], { actuales: antes }));
    // La emparejada por ISIN.
    expect(resultado.posiciones[0]).toMatchObject({ id: 'v1', tipo: 'etf', simbolo: 'AAA.DE', precioCompra: 8, valorReferencia: 600 });
    // La emparejada por nombre.
    expect(resultado.posiciones[1]).toMatchObject({ id: 'v2', valorReferencia: 400, nombre: 'Fondo Beta' });
    // Recuentos.
    expect(resultado).toMatchObject({ nuevas: 0, cambiadas: 2, quitadas: 1 });
    // Repetir no cambia nada (mismos objetos).
    const otra = prepararImportacionCartera(entrada([fila(CONOCIDO.nombre, 60), fila('Fondo Beta', 40)], { actuales: resultado.posiciones, hoy: '2027-02-01' }));
    // Sin cambios.
    expect(otra).toMatchObject({ nuevas: 0, cambiadas: 0, quitadas: 0 });
    // Los mismos objetos.
    expect(otra.posiciones[0]).toBe(resultado.posiciones[0]);
  });
});

// Nombres cambiados por el usuario.
describe('nombre al volver a importar', () => {
  // Posición anterior emparejada por ISIN, con el nombre que se indique.
  const anterior = (nombre: string): Posicion => ({ id: 'v1', cuentaId: 'c1', nombre, tipo: 'fondo', isin: CONOCIDO.isin, participaciones: 1, valorReferencia: 10, fechaReferencia: '2026-01-01' });
  // Nombre con el que queda tras importar el fondo conocido.
  const resultante = (nombre: string): string => prepararImportacionCartera(entrada([fila(CONOCIDO.nombre, 100)], { actuales: [anterior(nombre)] })).posiciones[0].nombre;

  it('conserva el que puso el usuario', () => {
    // Nombre propio.
    expect(resultante('Mi fondo')).toBe('Mi fondo');
  });

  it('actualiza el que venía del catálogo o del informe', () => {
    // Otro nombre del catálogo.
    expect(resultante(CATALOGO_FONDOS[1].nombre)).toBe(CONOCIDO.nombre);
    // El mismo del informe, escrito de otra forma.
    expect(resultante(CONOCIDO.nombre.toUpperCase())).toBe(CONOCIDO.nombre);
  });
});

// Nombre en pantalla.
describe('nombreVisible', () => {
  it('solo traduce el genérico de Morningstar', () => {
    // Genérico.
    expect(nombreVisible('Miscellaneous')).toBe('Otros (sin identificar en el PDF)');
    // El resto, igual.
    expect(nombreVisible('Alfa')).toBe('Alfa');
  });
});

// El nombre con el que venía en el informe.
describe('nombre del informe', () => {
  // El usuario cambia el nombre de una posición ya importada.
  const renombrar = (posiciones: Posicion[], i: number, cambios: Partial<Posicion>): Posicion[] => posiciones.map((p, n) => (n === i ? { ...p, ...cambios } : p));
  // Informe con un fondo que no está en el catálogo y la bolsa genérica.
  const FILAS = [fila('Fondo Inventado', 70), fila('Miscellaneous', 30, 'otro')];
  // Primera importación.
  const primera = () => prepararImportacionCartera(entrada(FILAS)).posiciones;

  it('se apunta al importar (el genérico, siempre igual)', () => {
    // La genérica escrita de otra forma.
    const { posiciones } = prepararImportacionCartera(entrada([FILAS[0], fila('MISCELLANEOUS', 30, 'otro')]));
    // Los dos nombres guardados.
    expect(posiciones.map((p) => p.nombreInforme)).toEqual(['Fondo Inventado', 'Miscellaneous']);
  });

  it('reconoce una renombrada que no está en el catálogo y conserva lo que puso el usuario', () => {
    // Nombre propio, tipo y precio de compra.
    const antes = renombrar(primera(), 0, { nombre: 'Mi fondo', tipo: 'etf', precioCompra: 9 });
    // Se vuelve a importar.
    const resultado = prepararImportacionCartera(entrada(FILAS, { actuales: antes, valorTotal: 2000 }));
    // La misma, con lo suyo.
    expect(resultado.posiciones[0]).toMatchObject({ id: antes[0].id, nombre: 'Mi fondo', nombreInforme: 'Fondo Inventado', tipo: 'etf', precioCompra: 9, valorReferencia: 1400 });
    // Ninguna nueva ni quitada.
    expect(resultado).toMatchObject({ nuevas: 0, quitadas: 0 });
  });

  it('reconoce «Otros» renombrado y con un ISIN puesto a mano', () => {
    // El usuario sabe qué había en la bolsa genérica.
    const antes = renombrar(primera(), 1, { nombre: 'Mi monetario', tipo: 'fondo', isin: 'US0378331005' });
    // Se vuelve a importar.
    const resultado = prepararImportacionCartera(entrada(FILAS, { actuales: antes }));
    // Sigue siendo la misma, con su nombre y su ISIN.
    expect(resultado.posiciones[1]).toMatchObject({ id: antes[1].id, nombre: 'Mi monetario', isin: 'US0378331005', tipo: 'fondo' });
    // Nada nuevo.
    expect(resultado).toMatchObject({ nuevas: 0, quitadas: 0 });
  });

  it('a los datos anteriores, sin el campo, se les apunta sin contarlos como cambiados', () => {
    // Como se guardaban antes.
    const antes = primera().map(({ nombreInforme: _quitado, ...p }) => p);
    // Mismo informe.
    const resultado = prepararImportacionCartera(entrada(FILAS, { actuales: antes }));
    // Con el campo.
    expect(resultado.posiciones.map((p) => p.nombreInforme)).toEqual(['Fondo Inventado', 'Miscellaneous']);
    // Sin cambios que contar.
    expect(resultado).toMatchObject({ nuevas: 0, cambiadas: 0, quitadas: 0 });
  });
});

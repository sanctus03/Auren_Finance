// Pruebas automáticas de las reglas del formulario de una inversión (formulario.ts).

// Funciones a probar.
import { camposDePosicion, parsearCantidad, prepararPosicion, type CamposPosicion, type ContextoPosicion } from './formulario';
// Tipos.
import type { Posicion } from './tipos';

// Hoy, fijo.
const HOY = '2027-01-05';
// Contexto sin precios.
const CONTEXTO: ContextoPosicion = { cuentaId: 'c1', nuevoId: () => 'nueva', precios: {}, moneda: 'EUR' };
// Campos de una acción bien escrita, con los cambios indicados.
const campos = (cambios: Partial<CamposPosicion> = {}): CamposPosicion => ({ nombre: ' Empresa ', tipo: 'accion', isin: '', simbolo: ' aaa.mc ', participaciones: '12,5', precioCompra: '10,1234', valor: '', ...cambios });
// Posición estimada que ya existía.
const ESTIMADA: Posicion = { id: 'p1', cuentaId: 'c1', nombre: 'Fondo', tipo: 'fondo', isin: 'US0378331005', participaciones: 33.33333333, estimadas: true, valorReferencia: 100, fechaReferencia: '2026-12-01' };

// Lectura de números.
describe('parsearCantidad', () => {
  it('admite coma decimal, muchos decimales y puntos de miles', () => {
    expect(parsearCantidad('12,345678')).toBe(12.345678); // Coma decimal.
    expect(parsearCantidad('1.234,5')).toBe(1234.5); // Miles y decimal.
    expect(parsearCantidad('0.125')).toBe(0.125); // Un punto: decimal.
    expect(parsearCantidad('-1')).toBeNull(); // Negativo.
    expect(parsearCantidad('')).toBeNull(); // Vacío.
  });
});

// Alta y edición.
describe('prepararPosicion', () => {
  it('prepara una posición nueva', () => {
    // Todo bien.
    const { posicion } = prepararPosicion(campos(), undefined, HOY, CONTEXTO);
    // Limpia; sin precio todavía, el valor es lo que costó.
    expect(posicion).toEqual({ id: 'nueva', cuentaId: 'c1', nombre: 'Empresa', tipo: 'accion', simbolo: 'AAA.MC', participaciones: 12.5, precioCompra: 10.1234, valorReferencia: 126.54, fechaReferencia: HOY });
  });

  it('usa el precio de mercado si ya se conoce', () => {
    // Precio inventado.
    const precios = { 'AAA.MC': { clave: 'AAA.MC', precio: 20, moneda: 'EUR' as const, precioOriginal: 20, monedaOriginal: 'EUR', fecha: HOY, cambioDia: null, fuente: 'yahoo' } };
    // 12,5 × 20.
    expect(prepararPosicion(campos(), undefined, HOY, { ...CONTEXTO, precios }).posicion?.valorReferencia).toBe(250);
  });

  it('pide lo que falta', () => {
    // Sin nombre, ISIN mal y sin participaciones.
    const mala = prepararPosicion(campos({ nombre: ' ', isin: 'US0378331006', participaciones: '0', precioCompra: 'x' }), undefined, HOY, CONTEXTO);
    // Sin posición.
    expect(mala.posicion).toBeNull();
    // Con sus errores.
    expect([mala.errores.nombre, mala.errores.isin, mala.errores.participaciones, mala.errores.precioCompra].every(Boolean)).toBe(true);
    // Sin mercado hace falta el valor.
    expect(prepararPosicion(campos({ simbolo: '', participaciones: '' }), undefined, HOY, CONTEXTO).errores.valor).not.toBeNull();
  });

  it('lo que no cotiza vale lo escrito', () => {
    // Sin ISIN ni símbolo.
    const { posicion } = prepararPosicion(campos({ tipo: 'otro', simbolo: '', participaciones: '', precioCompra: '', valor: '1.500,25' }), undefined, HOY, CONTEXTO);
    // Valor fijo.
    expect(posicion).toMatchObject({ participaciones: null, valorReferencia: 1500.25, precioCompra: null });
  });

  it('las participaciones dejan de ser estimadas solo si se editan', () => {
    // Guardar sin tocarlas.
    const igual = prepararPosicion({ ...camposDePosicion(ESTIMADA), nombre: 'Otro nombre' }, ESTIMADA, HOY, CONTEXTO).posicion;
    // Siguen estimadas y el valor conserva su fecha.
    expect(igual).toMatchObject({ estimadas: true, valorReferencia: 100, fechaReferencia: '2026-12-01' });
    // Cambiándolas.
    const cambiada = prepararPosicion({ ...camposDePosicion(ESTIMADA), participaciones: '66,66666666' }, ESTIMADA, HOY, CONTEXTO).posicion;
    // Ya no son estimadas y el valor va en proporción.
    expect(cambiada?.estimadas).toBeUndefined();
    // El doble.
    expect(cambiada).toMatchObject({ valorReferencia: 200, fechaReferencia: HOY });
  });

  it('una importada que espera precio se guarda sin escribir participaciones', () => { // Importada sin precio.
    // Importada y aún sin precio.
    const pendiente: Posicion = { ...ESTIMADA, participaciones: null, estimadas: undefined };
    // Se le cambia el nombre.
    const { posicion } = prepararPosicion({ ...camposDePosicion(pendiente), nombre: 'Otro' }, pendiente, HOY, CONTEXTO);
    // Conserva su valor y sigue pendiente.
    expect(posicion).toMatchObject({ nombre: 'Otro', participaciones: null, valorReferencia: 100, fechaReferencia: '2026-12-01' });
    // Nunca queda marcada como estimada.
    expect(posicion?.estimadas).toBeUndefined();
  });

  it('una de valor fijo que pasa a cotizar espera el precio con su valor', () => { // Valor fijo que pasa a cotizar.
    // Importada sin identificar.
    const fija: Posicion = { ...ESTIMADA, isin: undefined, participaciones: null, estimadas: undefined };
    // Se le pone un ISIN.
    const { posicion } = prepararPosicion({ ...camposDePosicion(fija), isin: 'US0378331005' }, fija, HOY, CONTEXTO);
    // Espera precio.
    expect(posicion).toMatchObject({ isin: 'US0378331005', participaciones: null, valorReferencia: 100 });
  });

  it('cambiar el valor de mercado de una estimada vuelve a calcular sus participaciones', () => { // Estimada a la que se cambia el ISIN.
    // Otro ISIN, sin tocar las participaciones.
    const { posicion } = prepararPosicion({ ...camposDePosicion(ESTIMADA), isin: 'US5949181045' }, ESTIMADA, HOY, CONTEXTO);
    // Las del valor anterior no sirven.
    expect(posicion).toMatchObject({ participaciones: null, valorReferencia: 100 });
  });
});

// Símbolo y nombre del informe.
describe('símbolo y nombre del informe', () => {
  it('un símbolo con forma imposible da error en vez de quedarse sin precio', () => {
    // Símbolos que el servidor nunca admitiría.
    for (const simbolo of ['^IBEX', 'SAN/MC', 'A'.repeat(21)]) {
      // Se intenta guardar.
      const { errores, posicion } = prepararPosicion(campos({ simbolo }), undefined, HOY, CONTEXTO);
      // No se guarda y se explica.
      expect([posicion, errores.simbolo !== null]).toEqual([null, true]);
    }
    // Uno bueno, escrito con minúsculas y espacios, no da error.
    expect(prepararPosicion(campos({ simbolo: ' btc-eur ' }), undefined, HOY, CONTEXTO).errores.simbolo).toBeNull();
  });

  it('al editar se conserva el nombre del informe', () => {
    // Importada.
    const importada: Posicion = { ...ESTIMADA, nombreInforme: 'Fondo' };
    // Se le cambia el nombre.
    const { posicion } = prepararPosicion({ ...camposDePosicion(importada), nombre: 'Mi fondo' }, importada, HOY, CONTEXTO);
    // Sigue ahí.
    expect(posicion).toMatchObject({ nombre: 'Mi fondo', nombreInforme: 'Fondo' });
  });
});

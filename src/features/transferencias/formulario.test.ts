// Pruebas automáticas del formulario de transferencias (datos inventados).

// Funciones a probar.
import { prepararTransferencia, previsualizarTransferencia, proponerCuentas, revisarTransferencia, type CamposTransferencia } from './formulario';

// Campos correctos (con los cambios de cada prueba).
const campos = (cambios: Partial<CamposTransferencia> = {}): CamposTransferencia => ({ importe: '1.234,56', desdeId: 'a', hastaId: 'b', fecha: '2026-12-10', nota: '  Hucha  ', ...cambios });
// Ids de prueba.
const nuevoId = () => 'nuevo';

// Formulario.
describe('formulario de transferencias', () => {
  it('prepara la transferencia con el importe leído y la nota recortada', () => {
    // Sin errores.
    expect(revisarTransferencia(campos())).toEqual({ importe: null, desde: null, hasta: null });
    // Lista para guardar.
    expect(prepararTransferencia(campos(), undefined, nuevoId)).toEqual({ id: 'nuevo', importe: 1234.56, fecha: '2026-12-10', desdeId: 'a', hastaId: 'b', nota: 'Hucha' });
  });

  it('pide un importe mayor que 0 y dos cuentas distintas', () => {
    // Importes que no valen.
    for (const importe of ['', '0', '-5', 'abc', '0,001']) expect(revisarTransferencia(campos({ importe })).importe).not.toBeNull();
    // Sin cuentas.
    expect(revisarTransferencia(campos({ desdeId: null, hastaId: null }))).toMatchObject({ desde: 'Elige la cuenta de origen', hasta: 'Elige la cuenta de destino' });
    // La misma.
    expect(revisarTransferencia(campos({ hastaId: 'a' })).hasta).toBe('Elige dos cuentas distintas');
    // Con errores no hay nada que guardar.
    expect(prepararTransferencia(campos({ hastaId: 'a' }), undefined, nuevoId)).toBeNull();
  });

  it('un lado vacío solo vale si ya lo estaba', () => {
    // La que se edita perdió su origen.
    const existente = { id: 't', importe: 5, fecha: '2026-12-01', desdeId: null, hastaId: 'b', nota: '' };
    // Se guarda con el mismo id.
    expect(prepararTransferencia(campos({ desdeId: null }), existente, nuevoId)).toMatchObject({ id: 't', desdeId: null, hastaId: 'b' });
    // El destino, que sí estaba, no se puede quitar.
    expect(revisarTransferencia(campos({ desdeId: null, hastaId: null }), existente).hasta).not.toBeNull();
  });
});

// Cuenta inventada.
const cuenta = (id: string, saldo: number, extractoHasta?: string) => ({ id, nombre: id, banco: '', tipo: 'corriente' as const, saldo, color: '#000000', ...(extractoHasta && { extractoHasta }) });
// Tres cuentas.
const CUENTAS = [cuenta('b', 50), cuenta('a', 100), cuenta('c', 10)];
// Lo que enseña la previa, resumido.
const resumen = (cambios: Partial<CamposTransferencia> = {}, existente?: Parameters<typeof previsualizarTransferencia>[2], cuentas = CUENTAS) => {
  // La previa.
  const previa = previsualizarTransferencia(cuentas, campos({ importe: '30', ...cambios }), existente);
  // Id, saldo actual y final de cada fila, y los avisos.
  return { filas: previa.filas.map((f) => [f.cuenta.id, f.cuenta.saldo, f.final]), enNegativo: previa.enNegativo?.id, conExtracto: previa.conExtracto.map((c) => c.id) };
};
// Transferencia ya guardada de «a» a «b» (los saldos de arriba ya la incluyen).
const GUARDADA = { id: 't', importe: 20, fecha: '2026-12-01', desdeId: 'a', hastaId: 'b', nota: '' };

// Vista previa.
describe('previsualizarTransferencia', () => {
  it('al crear enseña antes y después, con el origen primero', () => {
    // Sale de «a» y llega a «b».
    expect(resumen()).toEqual({ filas: [['a', 100, 70], ['b', 50, 80]], enNegativo: undefined, conExtracto: [] });
  });

  it('al editar no cuenta dos veces la que se edita', () => {
    // De 20 a 30: solo cambian 10.
    expect(resumen({}, GUARDADA).filas).toEqual([['a', 100, 90], ['b', 50, 60]]);
  });

  it('al cambiar de cuenta editando enseña también la que la pierde', () => {
    // El destino pasa de «b» a «c».
    expect(resumen({ hastaId: 'c' }, GUARDADA).filas).toEqual([['a', 100, 90], ['b', 50, 30], ['c', 10, 40]]);
  });

  it('avisa si la cuenta de origen queda en negativo', () => {
    // Más de lo que hay.
    expect(resumen({ importe: '100,01' }).enNegativo).toBe('a');
    // Justo lo que hay, no.
    expect(resumen({ importe: '100' }).enNegativo).toBeUndefined();
  });

  it('con un lado borrado enseña solo la cuenta que queda', () => {
    // Sin origen: no se toca ninguna otra.
    expect(resumen({ desdeId: null }, { ...GUARDADA, desdeId: null }).filas).toEqual([['b', 50, 60]]);
  });

  it('sin importe válido o sin dos cuentas distintas no hay filas', () => {
    // Importes que no valen.
    for (const importe of ['', '0', '-5', 'abc']) expect(resumen({ importe }).filas).toEqual([]);
    // La misma cuenta y ninguna.
    expect(resumen({ hastaId: 'a' }).filas).toEqual([]);
    expect(resumen({ desdeId: null, hastaId: null }).filas).toEqual([]);
  });

  it('señala las cuentas cuyo extracto ya cubre la fecha, solo al crear', () => {
    // El extracto de «a» llega hasta ese día; el de «b», hasta antes.
    const cuentas = [cuenta('a', 100, '2026-12-10'), cuenta('b', 50, '2026-12-09'), cuenta('c', 10, '2026-12-31')];
    // Solo «a» (y también sin importe escrito).
    expect(resumen({}, undefined, cuentas).conExtracto).toEqual(['a']);
    expect(resumen({ importe: '' }, undefined, cuentas).conExtracto).toEqual(['a']);
    // Al editar, ninguno.
    expect(resumen({}, GUARDADA, cuentas).conExtracto).toEqual([]);
  });
});

// Cuentas propuestas.
describe('proponerCuentas', () => {
  it('sin transferencias propone la primera y otra distinta', () => {
    // Las dos primeras.
    expect(proponerCuentas(CUENTAS, [])).toEqual({ desdeId: 'b', hastaId: 'a' });
    // Sin cuentas, nada.
    expect(proponerCuentas([], [])).toEqual({ desdeId: null, hastaId: null });
  });

  it('repite la última, saltando las que tienen una cuenta borrada', () => {
    // La última apuntada ya no tiene destino.
    const lista = [{ ...GUARDADA, hastaId: 'c' }, { ...GUARDADA, id: 'u', desdeId: 'c', hastaId: 'x' }];
    expect(proponerCuentas(CUENTAS, lista)).toEqual({ desdeId: 'a', hastaId: 'c' });
  });

  it('respeta la cuenta desde la que se abre y su último destino', () => {
    // Desde «c», que la última vez envió a «a».
    const lista = [{ ...GUARDADA, desdeId: 'c', hastaId: 'a' }, GUARDADA];
    expect(proponerCuentas(CUENTAS, lista, 'c')).toEqual({ desdeId: 'c', hastaId: 'a' });
    // Una que no existe se ignora.
    expect(proponerCuentas(CUENTAS, lista, 'x')).toEqual({ desdeId: 'a', hastaId: 'b' });
  });
});

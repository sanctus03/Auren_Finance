// =============================================================================
// PRUEBAS · TEXTOS DE LA SINCRONIZACIÓN E IDENTIFICADORES FIJOS
// -----------------------------------------------------------------------------
// Comprueban el nombre del dispositivo, cómo se cuenta un conflicto y el estado
// en palabras, y que lo que la app crea sola (intereses, cobros de fijos) usa
// identificadores fijos para no duplicarse entre dispositivos.
// =============================================================================

// Idioma de los textos.
import { fijarIdioma } from '@/compartido/idioma/traducir';
// Almacén de datos.
import { DATOS_INICIALES, idFijo, idIntereses, useAlmacen } from '@/datos/almacen';

// Lo que se prueba.
import { describirConflicto, describirEstado, nombreDispositivo, resumenBorrado } from './textos';
// Tipos.
import type { Conflicto, EstadoVisible } from './tipos';

// Nombre del dispositivo a partir del navegador.
describe('nombre del dispositivo', () => {
  // Casos habituales.
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', 0, 'iPhone'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 5, 'iPad'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 0, 'Mac · Safari'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36', 0, 'Windows · Chrome'],
    ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0', 0, 'Windows · Edge'],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36', 5, 'Android'],
    ['', 0, 'Dispositivo'],
  ])('reconoce %s', (agente, toques, nombre) => {
    // El esperado.
    expect(nombreDispositivo(agente, toques)).toBe(nombre);
  });
});

// Conflictos en palabras.
describe('textos de los conflictos', () => {
  // Datos para nombrar cuentas y calcular saldos.
  const contexto = {
    cuentas: [{ id: 'c1', nombre: 'Nómina', banco: '', tipo: 'corriente' as const, saldo: 100, color: '#000' }],
    movimientos: [{ id: 'm9', tipo: 'gasto' as const, importe: 20, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: 'c1', nota: '', recurrenteId: null }],
    transferencias: [] as { id: string; importe: number; fecha: string; desdeId: string | null; hastaId: string | null; nota: string }[],
    moneda: 'EUR' as const,
  };

  // Una edición doble de un movimiento.
  it('cuenta qué puso cada dispositivo con importes y nombres', () => {
    // Conflicto de importe y cuenta.
    const conflicto: Conflicto = {
      id: 'x', clase: 'edicion', tipo: 'movimiento', registroId: 'm1', campos: ['importe', 'cuentaId'], fecha: '2026-12-02T10:00:00Z',
      aplicada: { dispositivo: 'iPhone', datos: { tipo: 'gasto', nota: 'Cena', importe: 12, cuentaId: 'c1' } },
      descartada: { dispositivo: 'Mac · Safari', datos: { tipo: 'gasto', nota: 'Cena', importe: 15.5, cuentaId: null } },
    };
    // En palabras.
    const palabras = describirConflicto(conflicto, contexto);
    // Título, lados y botones.
    expect(palabras.titulo).toBe('Gasto «Cena»');
    expect(palabras.aplicada.encabezado).toBe('Ahora (iPhone)');
    expect(palabras.aplicada.lineas.join('|')).toMatch(/Importe: 12,00.€\|Cuenta: Nómina/);
    expect(palabras.descartada.lineas.join('|')).toMatch(/Importe: 15,50.€\|Cuenta: Sin cuenta/);
    expect(palabras.botonDescartada).toBe('Usar la otra versión');
  });

  // Un borrado contra una edición.
  it('en un borrado ofrece dejarlo o recuperarlo', () => {
    // Cuenta borrada en un sitio y editada en otro.
    const conflicto: Conflicto = {
      id: 'y', clase: 'borrado', tipo: 'cuenta', registroId: 'c1', campos: [], fecha: '2026-12-02T10:00:00Z',
      aplicada: { dispositivo: 'iPhone', datos: null },
      descartada: { dispositivo: 'iPad', datos: { nombre: 'Ahorro', saldoInicial: 120 } },
    };
    // En palabras.
    const palabras = describirConflicto(conflicto, contexto);
    // Lo que se ve.
    expect(palabras.aplicada.lineas).toEqual(['Borrado']);
    // El saldo que se vería: 120 − 20 del movimiento.
    expect(palabras.descartada.lineas.join('|')).toMatch(/Saldo: 100,00.€/);
    expect([palabras.botonAplicada, palabras.botonDescartada]).toEqual(['Dejarlo borrado', 'Recuperarlo']);
  });

  // El estado en palabras.
  it('enseña primero los errores y después lo que hay que revisar', () => {
    // Estado base.
    const estado: EstadoVisible = { fase: 'sincronizado', pendientes: 0, borrados: 0, motivo: null, ultimaSync: null };
    expect(describirEstado(estado, 0).corto).toBe('Sincronizado');
    expect(describirEstado(estado, 2).corto).toBe('2 por revisar');
    expect(describirEstado({ ...estado, fase: 'error', motivo: 'sesion' }, 2).corto).toBe('Error');
    expect(describirEstado({ ...estado, fase: 'pendiente', pendientes: 3 }, 0).corto).toBe('3 pendientes');
  });

  // La cabecera dice cuántos cambios esperan, con su singular.
  it('dice el número sin conexión y usa el singular', () => {
    // Estado base.
    const estado: EstadoVisible = { fase: 'sin-conexion', pendientes: 3, borrados: 0, motivo: null, ultimaSync: null };
    expect(describirEstado(estado, 0).corto).toBe('Sin conexión · 3');
    expect(describirEstado({ ...estado, pendientes: 0 }, 0).corto).toBe('Sin conexión');
    expect(describirEstado({ ...estado, fase: 'pendiente', pendientes: 1 }, 0).corto).toBe('1 pendiente');
    // En inglés también.
    fijarIdioma('en');
    expect(describirEstado(estado, 0).corto).toBe('Offline · 3');
    expect(describirEstado({ ...estado, fase: 'pendiente', pendientes: 1 }, 0).corto).toBe('1 pending');
    expect(describirEstado({ ...estado, fase: 'pendiente', pendientes: 1 }, 0).largo).toBe('1 pending change');
    fijarIdioma('es');
  });

  // El borrado masivo se cuenta por tipo.
  it('describe un borrado masivo con palabras normales', () => {
    expect(resumenBorrado(27, { movimiento: 16, cuenta: 4, recurrente: 7 })).toBe('4 cuentas, 16 movimientos, 7 fijos');
    expect(resumenBorrado(2, { cuenta: 1, objetivo: 1 })).toBe('1 cuenta, 1 objetivo');
    // Sin detalle, el total.
    expect(resumenBorrado(33, undefined)).toBe('33 elementos');
    // La cabecera ya no dice «Confirmar».
    const estado: EstadoVisible = { fase: 'confirmar-borrado', pendientes: 12, borrados: 12, borradosPorTipo: { movimiento: 12 }, motivo: null, ultimaSync: null };
    expect(describirEstado(estado, 0).corto).toBe('Borrado en pausa');
    expect(describirEstado(estado, 0).largo).toBe('Se van a borrar: 12 movimientos. Decide qué hacer.');
  });
});

// Identificadores fijos.
describe('identificadores de lo que la app crea sola', () => {
  // Cuenta remunerada y gasto fijo.
  beforeEach(() => {
    useAlmacen.setState({
      ...DATOS_INICIALES,
      cuentas: [{ id: 'c1', nombre: 'Ahorro', banco: '', tipo: 'ahorro', saldo: 100000, color: '#000', tae: 3, interesesHasta: '2026-11-30' }],
      recurrentes: [{ id: 'r1', tipo: 'gasto', nombre: 'Alquiler', importe: 500, categoriaId: 'vivienda', cuentaId: 'c1', diaDelMes: 1 }],
    });
  });

  // Intereses y fijos.
  it('usa el mismo id en cualquier dispositivo', () => {
    // Intereses de diciembre.
    useAlmacen.getState().aplicarIntereses('2026-12-03');
    // Alquiler de diciembre.
    useAlmacen.getState().marcarRecurrente('r1', '2026-12', true);
    expect(useAlmacen.getState().movimientos.map((m) => m.id)).toEqual([idIntereses('c1', '2026-12'), idFijo('r1', '2026-12')]);
    expect(idFijo('r1', '2026-12')).toBe('fijo-r1-2026-12');
  });

  // Si el id ya lo usa otro movimiento, no se pisa.
  it('no sustituye un movimiento que ya tenga ese id', () => {
    // El cobro de diciembre, movido a mano a enero.
    useAlmacen.getState().marcarRecurrente('r1', '2026-12', true);
    useAlmacen.getState().guardarMovimiento({ ...useAlmacen.getState().movimientos[0], fecha: '2027-01-02' });
    // Volver a marcar diciembre crea otro.
    useAlmacen.getState().marcarRecurrente('r1', '2026-12', true);
    expect(useAlmacen.getState().movimientos).toHaveLength(2);
  });
});

// Conflictos de transferencias entre cuentas.
describe('textos de las transferencias', () => {
  // Dos cuentas y una transferencia de 30 de la primera a la segunda.
  const contexto = {
    cuentas: [{ id: 'c1', nombre: 'Nómina', banco: '', tipo: 'corriente' as const, saldo: 70, color: '#000' }, { id: 'c2', nombre: 'Ahorro', banco: '', tipo: 'ahorro' as const, saldo: 30, color: '#000' }],
    movimientos: [],
    transferencias: [{ id: 't1', importe: 30, fecha: '2026-12-01', desdeId: 'c1', hastaId: 'c2', nota: '' }],
    moneda: 'EUR' as const,
  };
  // Versión de la transferencia.
  const datos = { importe: 30, fecha: '2026-12-01', desdeId: 'c1', hastaId: 'c2', nota: '' };

  // Título y campos.
  it('las nombra con la nota o con las dos cuentas y enseña «Desde» y «Hacia»', () => {
    // Cambio doble de las cuentas.
    const conflicto: Conflicto = {
      id: 'x', clase: 'edicion', tipo: 'transferencia', registroId: 't1', campos: ['desdeId', 'hastaId'], fecha: '2026-12-02T10:00:00Z',
      aplicada: { dispositivo: 'iPhone', datos },
      descartada: { dispositivo: 'iPad', datos: { ...datos, desdeId: 'c2', hastaId: null } },
    };
    // En palabras.
    const palabras = describirConflicto(conflicto, contexto);
    // Sin nota: de dónde a dónde.
    expect(palabras.titulo).toBe('Transferencia «Nómina → Ahorro»');
    // Las cuentas por su nombre.
    expect(palabras.aplicada.lineas).toEqual(['Desde: Nómina', 'Hacia: Ahorro']);
    expect(palabras.descartada.lineas).toEqual(['Desde: Ahorro', 'Hacia: Sin cuenta']);
    // Con nota, la nota.
    expect(describirConflicto({ ...conflicto, aplicada: { dispositivo: 'iPhone', datos: { ...datos, nota: 'Hucha' } } }, contexto).titulo).toBe('Transferencia «Hucha»');
  });

  // Saldo y recuento.
  it('cuenta las transferencias en el saldo que enseña y en el resumen de borrados', () => {
    // Cuenta borrada contra editada.
    const conflicto: Conflicto = {
      id: 'y', clase: 'borrado', tipo: 'cuenta', registroId: 'c2', campos: [], fecha: '2026-12-02T10:00:00Z',
      aplicada: { dispositivo: 'iPhone', datos: null },
      descartada: { dispositivo: 'iPad', datos: { nombre: 'Ahorro', saldoInicial: 120 } },
    };
    // 120 + 30 que llegaron.
    expect(describirConflicto(conflicto, contexto).descartada.lineas.join('|')).toMatch(/Saldo: 150,00/);
    // Singular y plural.
    expect(resumenBorrado(1, { transferencia: 1 })).toBe('1 transferencia');
    expect(resumenBorrado(3, { transferencia: 3 })).toBe('3 transferencias');
  });
});

// Pruebas automáticas del efecto de pulsar (funciones puras: no dibujan nada).

// Funciones a probar.
import { DURACION_VUELTA, ESCALA_PULSADA, estiloPulsado, transicionPresion, type OpcionesPulsado, type VariantePulsable } from './presion';

// Relleno de ejemplo para las filas.
const RELLENO = 'rgba(120, 120, 128, 0.12)';
// Sombra corta de ejemplo.
const SOMBRA = '0 1px 2px rgba(0, 0, 0, 0.1)';

// Atajo: opciones por defecto con lo que cambia en cada prueba.
function opciones(cambios: Partial<OpcionesPulsado> & { variante: VariantePulsable }): OpcionesPulsado {
  // Pulsado, con movimiento y sin sombra corta, salvo que se diga otra cosa.
  return { pulsado: true, reducido: false, relleno: RELLENO, ...cambios };
}

// Estilo mientras se pulsa, para cada tipo y ajuste de movimiento.
describe('estiloPulsado', () => {
  // Sin dedo encima no se añade nada, sea cual sea el tipo.
  it('no añade nada si no se pulsa', () => {
    // Los tres tipos, con y sin movimiento.
    for (const variante of ['boton', 'fila', 'tarjeta'] as const) {
      for (const reducido of [false, true]) {
        expect(estiloPulsado(opciones({ variante, pulsado: false, reducido }))).toBeNull();
      }
    }
  });
  // Botón con movimiento: se hunde con la escala de todos.
  it('el botón se hunde con movimiento', () => {
    // Estilo del botón pulsado.
    const estilo = estiloPulsado(opciones({ variante: 'boton' }));
    // Escala común y sin cambio de opacidad.
    expect(estilo?.transform).toEqual([{ scale: ESCALA_PULSADA }]);
    expect(estilo?.opacity).toBeUndefined();
  });
  // Botón con una escala propia.
  it('el botón admite otra escala', () => {
    expect(estiloPulsado(opciones({ variante: 'boton', escala: 0.9 }))?.transform).toEqual([{ scale: 0.9 }]);
  });
  // Botón sin movimiento: solo se aclara.
  it('el botón se aclara sin movimiento', () => {
    // Estilo del botón pulsado con «Reducir movimiento».
    const estilo = estiloPulsado(opciones({ variante: 'boton', reducido: true }));
    // Sin escala y con menos opacidad.
    expect(estilo?.transform).toBeUndefined();
    expect(estilo?.opacity).toBeLessThan(1);
  });
  // Fila: resaltado de fondo, igual con o sin movimiento, y nunca escala.
  it('la fila se resalta con el relleno y no se hunde', () => {
    // Con y sin movimiento.
    for (const reducido of [false, true]) {
      const estilo = estiloPulsado(opciones({ variante: 'fila', reducido }));
      expect(estilo?.backgroundColor).toBe(RELLENO);
      expect(estilo?.transform).toBeUndefined();
      expect(estilo?.opacity).toBeUndefined();
    }
  });
  // Tarjeta con movimiento: el giro y el hundimiento los pone la inclinación; aquí no hay transform.
  it('la tarjeta no pone transform (lo pone la inclinación 3D)', () => {
    expect(estiloPulsado(opciones({ variante: 'tarjeta' }))?.transform).toBeUndefined();
  });
  // Tarjeta sin movimiento: se aclara.
  it('la tarjeta se aclara sin movimiento', () => {
    expect(estiloPulsado(opciones({ variante: 'tarjeta', reducido: true }))?.opacity).toBeLessThan(1);
  });
  // La sombra corta se añade solo si se pide, en cualquier tipo.
  it('añade la sombra corta solo si se pide', () => {
    // Con sombra.
    for (const variante of ['boton', 'fila', 'tarjeta'] as const) {
      expect(estiloPulsado(opciones({ variante, sombraPulsada: SOMBRA }))?.boxShadow).toBe(SOMBRA);
      expect(estiloPulsado(opciones({ variante }))?.boxShadow).toBeUndefined();
    }
  });
});

// Transición de vuelta (en las pruebas la plataforma no es la web, así que no hay transición CSS).
describe('transicionPresion', () => {
  // Fuera de la web no hay nada que añadir.
  it('no añade estilo fuera de la web', () => {
    expect(transicionPresion()).toEqual({});
    expect(transicionPresion(DURACION_VUELTA)).toEqual({});
  });
});

// =============================================================================
// PRUEBAS AUTOMÁTICAS · ORDENAR INICIO ARRASTRANDO
// -----------------------------------------------------------------------------
// Comprueban las cuentas del arrastre de la hoja «Personalizar Inicio»: a qué
// puesto va un bloque, cuánto se apartan los demás, dónde cae al soltarlo, que
// no se sale de la lista, la goma de los extremos, la velocidad, el muelle y el
// desplazamiento automático de la página.
// =============================================================================

// Funciones a probar.
import { conGoma, desplazamientoFila, desplazamientoFinal, destinoArrastre, limitarArrastre, muelle, velocidadAlSoltar, velocidadDesplazamiento } from './arrastre';
// Mover un bloque a un puesto concreto.
import { DISENO_INICIAL, moverBloqueA } from './diseno';

// Cuatro filas: tres de 50 px y una de 70 px, con 8 px de separación.
const ALTOS = [50, 50, 70, 50];
// Donde empieza cada una: 0, 58, 116 y 194.
const ARRIBA = [0, 58, 116, 194];

// Puesto al que va el bloque.
describe('destinoArrastre', () => {
  // Sin moverse, se queda en su sitio.
  test('se queda en su puesto si apenas se mueve', () => {
    // Movimientos pequeños hacia arriba y abajo.
    expect(destinoArrastre(ARRIBA, ALTOS, 1, 0)).toBe(1);
    expect(destinoArrastre(ARRIBA, ALTOS, 1, 20)).toBe(1);
    expect(destinoArrastre(ARRIBA, ALTOS, 1, -20)).toBe(1);
  });

  // Al pasar la mitad de otra fila, ocupa su puesto.
  test('baja o sube cuando su borde pasa la mitad de otra fila', () => {
    // Fila 1 (58 a 108). La mitad de la 2 está en 151: bajando 50 px su borde llega a 158 y la pasa.
    expect(destinoArrastre(ARRIBA, ALTOS, 1, 50)).toBe(2);
    // Bajando 40 px se queda en 148: aún no.
    expect(destinoArrastre(ARRIBA, ALTOS, 1, 40)).toBe(1);
    // Bajando mucho llega al final.
    expect(destinoArrastre(ARRIBA, ALTOS, 1, 500)).toBe(3);
    // Subiendo 40 px su borde de arriba llega a 18 (por encima de la mitad de la 0, que es 25).
    expect(destinoArrastre(ARRIBA, ALTOS, 1, -40)).toBe(0);
    // La última fila (194) sube 120 px hasta 74: pasa la mitad de la 2 (151) y la de la 1 (83).
    expect(destinoArrastre(ARRIBA, ALTOS, 3, -120)).toBe(1);
  });

  // Con el movimiento máximo siempre se llega al primer y al último puesto (aunque las filas midan distinto).
  test('siempre se alcanza el primer y el último puesto', () => {
    // Una fila alta (90 px) al final y otra baja (30 px) al principio.
    const altos = [30, 50, 90];
    // Empiezan en 0, 38 y 96.
    const arriba = [0, 38, 96];
    // La alta sube todo lo que le dejan y llega al primer puesto.
    expect(destinoArrastre(arriba, altos, 2, limitarArrastre(arriba, altos, 2, -999))).toBe(0);
    // La baja baja todo lo que le dejan y llega al último.
    expect(destinoArrastre(arriba, altos, 0, limitarArrastre(arriba, altos, 0, 999))).toBe(2);
  });
});

// Hueco que dejan las demás filas.
describe('desplazamientoFila', () => {
  // Bajando del 0 al 2, las filas 1 y 2 suben; la 3 no se mueve.
  test('las filas saltadas se apartan hacia el lado contrario', () => {
    // Paso del bloque: 58 px.
    expect([0, 1, 2, 3].map((i) => desplazamientoFila(i, 0, 2, 58))).toEqual([0, -58, -58, 0]);
    // Subiendo del 3 al 1, las filas 1 y 2 bajan.
    expect([0, 1, 2, 3].map((i) => desplazamientoFila(i, 3, 1, 58))).toEqual([0, 58, 58, 0]);
    // En su sitio, nadie se mueve.
    expect([0, 1, 2, 3].map((i) => desplazamientoFila(i, 2, 2, 78))).toEqual([0, 0, 0, 0]);
  });
});

// Dónde cae el bloque al soltarlo.
describe('desplazamientoFinal', () => {
  // Cae justo en el hueco que han dejado las demás.
  test('cae en el hueco del puesto nuevo', () => {
    // Del 0 al 2: su borde de abajo pasa de 50 a 186 (136 px).
    expect(desplazamientoFinal(ARRIBA, ALTOS, 0, 2)).toBe(136);
    // Del 3 al 1: su borde de arriba pasa de 194 a 58 (-136 px).
    expect(desplazamientoFinal(ARRIBA, ALTOS, 3, 1)).toBe(-136);
    // En su sitio: nada.
    expect(desplazamientoFinal(ARRIBA, ALTOS, 2, 2)).toBe(0);
  });
});

// Sin salirse de la lista.
describe('limitarArrastre', () => {
  // No pasa del principio ni del final.
  test('no deja salir el bloque de la lista', () => {
    // La fila 1 sube como mucho 58 px y baja como mucho 136 px.
    expect(limitarArrastre(ARRIBA, ALTOS, 1, -300)).toBe(-58);
    expect(limitarArrastre(ARRIBA, ALTOS, 1, 300)).toBe(136);
    // Dentro de los límites, igual.
    expect(limitarArrastre(ARRIBA, ALTOS, 1, 40)).toBe(40);
    // Puesto raro: sin moverse.
    expect(limitarArrastre(ARRIBA, ALTOS, 9, 40)).toBe(0);
  });
});

// La goma de los extremos.
describe('conGoma', () => {
  // Dentro, igual que el dedo; fuera, cada vez cuesta más.
  test('sigue 1:1 dentro y resiste fuera', () => {
    // Dentro de los límites no cambia.
    expect(conGoma(30, -58, 136)).toBe(30);
    // 100 px por debajo del máximo: (100·0,55·40)/(40+55).
    expect(conGoma(236, -58, 136)).toBeCloseTo(136 + 2200 / 95);
    // Lo mismo por arriba.
    expect(conGoma(-158, -58, 136)).toBeCloseTo(-58 - 2200 / 95);
    // Por mucho que se tire, nunca pasa de 40 px.
    expect(conGoma(100000, -58, 136)).toBeLessThan(176);
  });
});

// Velocidad del dedo al soltar.
describe('velocidadAlSoltar', () => {
  // Recorrido entre tiempo de las últimas muestras.
  test('usa las muestras recientes y limita la velocidad', () => {
    // La primera es vieja: solo cuentan las otras (32 px en 32 ms).
    expect(velocidadAlSoltar([{ t: 0, y: 500 }, { t: 168, y: 10 }, { t: 200, y: 42 }], 205)).toBe(1);
    // Muy rápido: como mucho ±3.
    expect(velocidadAlSoltar([{ t: 0, y: 0 }, { t: 10, y: -100 }], 10)).toBe(-3);
  });

  // Dedo parado o sin datos.
  test('es 0 con el dedo parado o con menos de dos muestras', () => {
    // La última muestra es de hace 70 ms.
    expect(velocidadAlSoltar([{ t: 0, y: 0 }, { t: 10, y: 20 }], 80)).toBe(0);
    // Una sola muestra, o ninguna.
    expect(velocidadAlSoltar([{ t: 0, y: 0 }], 5)).toBe(0);
    expect(velocidadAlSoltar([], 5)).toBe(0);
  });
});

// Muelle al soltar.
describe('muelle', () => {
  // Empieza donde estaba y acaba justo en su sitio.
  test('va desde donde se soltó hasta 0 en menos de 700 ms', () => {
    // 100 px por debajo, sin velocidad.
    const { posiciones, duracion } = muelle(100, 0);
    // Principio y final exactos.
    expect(posiciones[0]).toBe(100);
    expect(posiciones[posiciones.length - 1]).toBe(0);
    // Dura algo, pero no más del máximo.
    expect(duracion).toBeGreaterThan(200);
    expect(duracion).toBeLessThanOrEqual(700);
  });

  // La velocidad del dedo cuenta.
  test('hereda la velocidad del dedo', () => {
    // Lanzado alejándose del destino: primero sigue alejándose.
    expect(muelle(50, 2).posiciones[1]).toBeGreaterThan(50);
    // Ya en su sitio y quieto: no hay nada que animar.
    expect(muelle(0, 0)).toEqual({ posiciones: [0], duracion: 0 });
  });
});

// Cambiar el orden al soltar.
describe('moverBloqueA', () => {
  // Saca el bloque de su sitio y lo pone en el puesto nuevo.
  test('lleva un bloque a cualquier puesto', () => {
    // «Objetivos» (puesto 4) sube al puesto 1, justo debajo del dinero total.
    expect(moverBloqueA(DISENO_INICIAL, 'objetivos', 1).orden).toEqual(['total', 'objetivos', 'accesos', 'mes', 'cuentas', 'baldosas', 'nota']);
    // «Dinero total» baja al final.
    expect(moverBloqueA(DISENO_INICIAL, 'total', 6).orden).toEqual(['accesos', 'mes', 'cuentas', 'objetivos', 'baldosas', 'nota', 'total']);
  });

  // Puestos fuera de la lista o el mismo puesto: sin cambios.
  test('no cambia nada si el puesto no vale', () => {
    // El mismo puesto.
    expect(moverBloqueA(DISENO_INICIAL, 'mes', 2)).toBe(DISENO_INICIAL);
    // Fuera de la lista.
    expect(moverBloqueA(DISENO_INICIAL, 'mes', 9)).toBe(DISENO_INICIAL);
    expect(moverBloqueA(DISENO_INICIAL, 'mes', -1)).toBe(DISENO_INICIAL);
  });
});

// Página que se desplaza sola al acercar el dedo a un borde.
describe('velocidadDesplazamiento', () => {
  // Caja de 0 a 800 px de alto.
  const velocidad = (y: number, y0: number) => velocidadDesplazamiento(y, y0, 0, 800);

  // En el centro no se mueve.
  test('no se desplaza lejos de los bordes', () => {
    // Ni subiendo ni bajando.
    expect(velocidad(400, 300)).toBe(0);
    expect(velocidad(400, 500)).toBe(0);
  });

  // Más rápido cuanto más cerca del borde, con un tope.
  test('acelera al acercarse al borde sin pasar del máximo', () => {
    // Hacia abajo.
    expect(velocidad(700, 400)).toBeGreaterThan(0);
    expect(velocidad(780, 400)).toBeGreaterThan(velocidad(700, 400));
    expect(velocidad(900, 400)).toBeCloseTo(0.84);
    // Hacia arriba.
    expect(velocidad(60, 400)).toBeCloseTo(-0.42);
    expect(velocidad(-50, 400)).toBeCloseTo(-0.84);
  });

  // Coger un bloque que ya está junto al borde no dispara nada.
  test('solo se desplaza si el dedo se ha movido 8 px hacia ese lado', () => {
    // Recién cogido o casi quieto.
    expect(velocidad(750, 750)).toBe(0);
    expect(velocidad(757, 750)).toBe(0);
    expect(velocidad(758, 750)).toBeGreaterThan(0);
    expect(velocidad(60, 60)).toBe(0);
    expect(velocidad(52, 60)).toBeLessThan(0);
    // Alejándose del borde de abajo no baja.
    expect(velocidad(740, 750)).toBe(0);
  });
});

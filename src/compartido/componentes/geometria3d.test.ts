// Pruebas automáticas de la geometría de los gráficos en 3D.

// Funciones a probar.
import {
  bordeArco,
  caraCorteVisible,
  luzPared,
  oscuridadLuz,
  caraSuperior,
  desplazamiento,
  medidasTarta,
  normalizar,
  proyectar,
  puntoEnTarta,
  sombrear,
  suavizar,
  tramosParedExterior,
  tramosParedInterior,
  TARTA,
  type Vista3D,
} from './geometria3d';

// Vista plana (desde arriba) y vista inclinada, ambas con centro en (100, 100).
const PLANA: Vista3D = { cx: 100, cy: 100, k: 1 };
const INCLINADA: Vista3D = { cx: 100, cy: 100, k: 0.5 };

// Proyección de puntos.
describe('proyectar', () => {
  // 0° es arriba y 90° a la derecha (como las agujas del reloj).
  it('coloca 0° arriba y 90° a la derecha', () => {
    // Arriba.
    expect(proyectar(PLANA, 50, 0)).toEqual({ x: 100, y: 50 });
    // Derecha (con margen por los decimales del seno y el coseno).
    const derecha = proyectar(PLANA, 50, 90);
    expect(derecha.x).toBeCloseTo(150);
    expect(derecha.y).toBeCloseTo(100);
  });
  // Al inclinar, lo vertical se aplasta y la altura sube el punto.
  it('aplasta en vertical y sube con la altura', () => {
    // Arriba, aplastado a la mitad.
    expect(proyectar(INCLINADA, 50, 0)).toEqual({ x: 100, y: 75 });
    // Abajo y 10 píxeles más alto.
    expect(proyectar(INCLINADA, 50, 180, 10).y).toBeCloseTo(115);
  });
});

// Tocar la pantalla deshace la proyección.
describe('puntoEnTarta', () => {
  // Un punto proyectado vuelve a dar su ángulo y su radio.
  it('recupera el ángulo y la distancia de un punto proyectado', () => {
    // Probamos varios ángulos con la tarta inclinada y con grosor.
    for (const grados of [10, 95, 180, 275, 350]) {
      // Punto en la pantalla.
      const p = proyectar(INCLINADA, 60, grados, 12);
      // Al revés.
      const vuelta = puntoEnTarta(INCLINADA, p.x, p.y, 12);
      // Mismo ángulo y misma distancia.
      expect(vuelta.grados).toBeCloseTo(grados);
      expect(vuelta.distancia).toBeCloseTo(60);
    }
  });
});

// Partes visibles de las paredes.
describe('paredes visibles', () => {
  // La pared de fuera solo se ve en la mitad de delante.
  it('recorta la pared de fuera a la mitad de delante', () => {
    // Un quesito de 45° a 135°: se ve de 90° a 135°.
    expect(tramosParedExterior(45, 135)).toEqual([[90, 135]]);
    // Uno totalmente detrás no tiene pared visible.
    expect(tramosParedExterior(300, 350)).toEqual([]);
  });
  // La pared del hueco solo se ve en la mitad de atrás (al principio y al final de la vuelta).
  it('recorta la pared del hueco a la mitad de atrás', () => {
    // Un círculo completo: dos trozos.
    expect(tramosParedInterior(0, 359.99)).toEqual([
      [0, 90],
      [270, 359.99],
    ]);
    // Uno totalmente delante no tiene pared del hueco visible.
    expect(tramosParedInterior(120, 240)).toEqual([]);
  });
  // Las caras de corte se ven según el lado.
  it('sabe qué caras de corte miran hacia quien mira', () => {
    // El principio de un quesito se ve en la mitad izquierda.
    expect(caraCorteVisible(200, true)).toBe(true);
    expect(caraCorteVisible(60, true)).toBe(false);
    // El final, en la mitad derecha.
    expect(caraCorteVisible(60, false)).toBe(true);
    expect(caraCorteVisible(200, false)).toBe(false);
  });
});

// Trazos y utilidades.
describe('trazos y utilidades', () => {
  // La cara de arriba plana es el mismo trozo de anillo de siempre (arcos circulares).
  it('dibuja la cara de arriba con arcos de elipse', () => {
    // Trazo de un cuarto de anillo inclinado.
    const trazo = caraSuperior(INCLINADA, 80, 40, 0, 90, 0);
    // Empieza arriba (aplastado), usa arcos con radio vertical a la mitad y se cierra.
    expect(trazo.startsWith('M 100 60')).toBe(true);
    expect(trazo).toContain('A 80 40 0 0 1');
    expect(trazo.endsWith('Z')).toBe(true);
  });
  // El desplazamiento va hacia el ángulo central (aplastado en vertical).
  it('separa hacia el ángulo central', () => {
    // Hacia abajo (180°) con la mitad de aplastamiento.
    const d = desplazamiento(INCLINADA, 180, 10);
    expect(d.x).toBeCloseTo(0);
    expect(d.y).toBeCloseTo(5);
  });
  // Ángulos, colores y la curva de animación.
  it('normaliza ángulos, sombrea colores y suaviza', () => {
    // Ángulos fuera de rango.
    expect(normalizar(-90)).toBe(270);
    expect(normalizar(450)).toBe(90);
    // Oscurecer a la mitad y aclarar del todo.
    expect(sombrear('#FF0000', 0.5)).toBe('#800000');
    expect(sombrear('#000000', -1)).toBe('#ffffff');
    // Un color que no es #RRGGBB se deja igual.
    expect(sombrear('red', 0.5)).toBe('red');
    // La curva empieza en 0, acaba en 1 y no se sale.
    expect(suavizar(0)).toBe(0);
    expect(suavizar(1)).toBe(1);
    expect(suavizar(2)).toBe(1);
  });
});

// La tarta en 3D (1.6.6) cabe siempre en su dibujo.
describe('medidasTarta', () => {
  // Para los dos tamaños que usa la app (anillo de cuentas y quesitos de gastos).
  it.each([160, 200])('con %i de ancho, nada se sale por arriba ni por abajo', (tamano) => {
    // Medidas de la tarta.
    const { exterior, grosor, alto, cy } = medidasTarta(tamano);
    // El alto es menor que el ancho (la tarta inclinada ocupa menos en vertical).
    expect(alto).toBeLessThan(tamano);
    // Recorremos toda la vuelta, de 15 en 15 grados.
    for (let grados = 0; grados < 360; grados += 15) {
      // Quesito elegido: inclinado del todo, separado hacia fuera y levantado.
      const vistaElegida: Vista3D = { cx: tamano / 2, cy, k: TARTA.kElegido };
      // Su borde de fuera, arriba del todo (cara de arriba).
      const arriba = proyectar(vistaElegida, exterior + TARTA.separacion, grados, grosor + TARTA.elevacion);
      // No se sale por arriba.
      expect(arriba.y).toBeGreaterThanOrEqual(0);
      // Tarta en reposo: su base no se sale por abajo.
      const base = proyectar({ cx: tamano / 2, cy, k: TARTA.kReposo }, exterior, grados, 0);
      // Dentro del dibujo.
      expect(base.y).toBeLessThanOrEqual(alto);
      // Y tampoco por los lados.
      expect(arriba.x).toBeGreaterThanOrEqual(0);
      expect(arriba.x).toBeLessThanOrEqual(tamano);
    }
  });
});

// Luz de la tarta (arriba a la izquierda).
describe('luzPared', () => {
  // La normal que mira a la luz recibe el máximo y la contraria, el mínimo.
  it('da 1 hacia la luz y -1 de espaldas', () => {
    expect(luzPared(315)).toBeCloseTo(1);
    expect(luzPared(135)).toBeCloseTo(-1);
    // De canto (arriba a la derecha) no recibe luz directa.
    expect(luzPared(45)).toBeCloseTo(0);
  });
  // La pared de la izquierda está más iluminada que la de la derecha.
  it('ilumina más la izquierda que la derecha', () => {
    expect(luzPared(270)).toBeGreaterThan(luzPared(90));
  });
});

// Oscuridad según la luz.
describe('oscuridadLuz', () => {
  // Extremos y límites.
  it('va del mínimo (de cara) al máximo (de espaldas)', () => {
    expect(oscuridadLuz(1)).toBeCloseTo(0.04);
    expect(oscuridadLuz(-1)).toBeCloseTo(0.34);
    // Valores fuera de rango se recortan.
    expect(oscuridadLuz(5)).toBeCloseTo(0.04);
  });
});

// Borde de un arco.
describe('bordeArco', () => {
  // Es un trazo abierto: empieza con M, lleva un arco y no se cierra.
  it('es un trazo abierto con un arco', () => {
    const d = bordeArco(PLANA, 50, 90, 270, 0);
    expect(d.startsWith('M ')).toBe(true);
    expect(d).toContain('A ');
    expect(d).not.toContain('Z');
  });
});

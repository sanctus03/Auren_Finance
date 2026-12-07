// Pruebas de qué puntos del gráfico de líneas llevan esfera (1.7.5).

// Función que decide si un punto se marca.
import { puntoVisible } from './GraficoLineas';

// Grupo de pruebas de puntoVisible.
describe('puntoVisible', () => {
  // Con pocos puntos (por ejemplo, 12 meses) se marcan todos.
  it('marca todos los puntos si hay pocos', () => {
    // Doce valores iguales.
    const doce = Array.from({ length: 12 }, () => 0);
    // Todos visibles.
    expect(doce.every((_v, i) => puntoVisible(doce, i, null))).toBe(true);
  });

  // Un mes entero en cero: solo el último (antes salían 19 esferas en fila sobre el cero).
  it('en una línea plana solo marca el último', () => {
    // Diecinueve días sin ingresos.
    const plana = Array.from({ length: 19 }, () => 0);
    // Índices marcados.
    const marcados = plana.map((_v, i) => i).filter((i) => puntoVisible(plana, i, null));
    // Solo el último.
    expect(marcados).toEqual([18]);
  });

  // Con valores que suben a saltos: los saltos, el último y el tocado.
  it('marca los cambios, el último y el tocado', () => {
    // Acumulado de gastos: sube los días 2 y 5.
    const acumulado = [0, 0, 87, 87, 87, 112, 112, 112, 112, 112, 112, 112, 112, 112, 112];
    // Índices marcados con el día 9 tocado.
    const marcados = acumulado.map((_v, i) => i).filter((i) => puntoVisible(acumulado, i, 9));
    // Los dos saltos, el tocado y el último.
    expect(marcados).toEqual([2, 5, 9, 14]);
  });
});

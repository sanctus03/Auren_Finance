// =============================================================================
// PRUEBAS AUTOMÁTICAS · INICIO A TU GUSTO
// -----------------------------------------------------------------------------
// Comprueban que el diseño guardado de Inicio se lee con cuidado (sin bloques
// desconocidos ni repetidos, con los nuevos en su sitio y sin poder ocultar el
// acceso al asistente) y que mover y ocultar bloques funciona.
// =============================================================================

// Funciones a probar.
import { bloquesVisibles, cambiarVisible, DISENO_INICIAL, leerDiseno, moverBloque, moverEntreVisibles } from './diseno';

// Lectura del diseño guardado.
describe('leerDiseno', () => {
  // Valores raros: el diseño de fábrica.
  test('devuelve el diseño de fábrica si no hay nada válido', () => {
    // Nada, texto o null.
    expect(leerDiseno(undefined)).toEqual(DISENO_INICIAL);
    expect(leerDiseno('hola')).toEqual(DISENO_INICIAL);
    expect(leerDiseno(null)).toEqual(DISENO_INICIAL);
  });

  // Limpia lo desconocido y lo repetido, y añade lo que falta.
  test('quita bloques desconocidos o repetidos y añade los que faltan', () => {
    // Orden guardado con un bloque raro, uno repetido y sin "objetivos".
    const leido = leerDiseno({ orden: ['cuentas', 'raro', 'total', 'cuentas', 'accesos', 'mes', 'baldosas', 'nota'], ocultos: ['nota', 'raro'] });
    // "objetivos" entra justo después de su anterior de fábrica ("cuentas").
    expect(leido.orden).toEqual(['cuentas', 'objetivos', 'total', 'accesos', 'mes', 'baldosas', 'nota']);
    // Solo se ocultan bloques conocidos.
    expect(leido.ocultos).toEqual(['nota']);
  });

  // El acceso al asistente no se puede ocultar.
  test('nunca oculta las baldosas (único acceso al asistente)', () => {
    // Guardado con las baldosas ocultas (copia manipulada).
    const leido = leerDiseno({ orden: DISENO_INICIAL.orden, ocultos: ['baldosas'] });
    // Se ven.
    expect(bloquesVisibles(leido)).toContain('baldosas');
  });
});

// Cambios.
describe('mover y ocultar', () => {
  // Subir y bajar.
  test('mueve un bloque arriba o abajo sin salirse', () => {
    // "accesos" sube al primer puesto.
    expect(moverBloque(DISENO_INICIAL, 'accesos', -1).orden.slice(0, 2)).toEqual(['accesos', 'total']);
    // El primero no puede subir más.
    expect(moverBloque(DISENO_INICIAL, 'total', -1)).toBe(DISENO_INICIAL);
    // El último no puede bajar más.
    expect(moverBloque(DISENO_INICIAL, 'nota', 1)).toBe(DISENO_INICIAL);
  });

  // Arrastrar en Inicio, con bloques ocultos por medio.
  test('mueve entre los visibles respetando los ocultos', () => {
    // Con "accesos" y "cuentas" ocultos se ven: total, mes, objetivos, baldosas y nota.
    const diseno = { ...DISENO_INICIAL, ocultos: ['accesos' as const, 'cuentas' as const] };
    // Bajando: "total" queda justo detrás de "objetivos" (puesto 2 entre los visibles).
    expect(moverEntreVisibles(diseno, 'total', 2).orden).toEqual(['accesos', 'mes', 'cuentas', 'objetivos', 'total', 'baldosas', 'nota']);
    // Subiendo: "objetivos" queda justo delante de "mes".
    expect(moverEntreVisibles(diseno, 'objetivos', 1).orden).toEqual(['total', 'accesos', 'objetivos', 'mes', 'cuentas', 'baldosas', 'nota']);
    // Mismo puesto, puesto fuera de la lista o bloque oculto: sin cambios.
    expect(moverEntreVisibles(diseno, 'mes', 1)).toBe(diseno);
    expect(moverEntreVisibles(diseno, 'total', -1)).toBe(diseno);
    expect(moverEntreVisibles(diseno, 'nota', 5)).toBe(diseno);
    expect(moverEntreVisibles(diseno, 'accesos', 0)).toBe(diseno);
  });

  // Ocultar y mostrar.
  test('oculta y vuelve a mostrar un bloque', () => {
    // Ocultamos "mes".
    const sinMes = cambiarVisible(DISENO_INICIAL, 'mes', false);
    // Ya no se ve.
    expect(bloquesVisibles(sinMes)).not.toContain('mes');
    // Lo volvemos a mostrar.
    expect(bloquesVisibles(cambiarVisible(sinMes, 'mes', true))).toContain('mes');
    // Las baldosas no se pueden ocultar.
    expect(cambiarVisible(DISENO_INICIAL, 'baldosas', false)).toBe(DISENO_INICIAL);
  });
});

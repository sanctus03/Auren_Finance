// Pruebas de la protección de `history.go` (ver historialWeb.ts).

// Lo que se prueba.
import { protegerHistorial, saltoSeSaleDeLaApp } from './historialWeb';

// La decisión, sin navegador.
describe('saltoSeSaleDeLaApp', () => {
  // Solo se ignora lo que iría antes de la primera entrada.
  it('ignora únicamente los saltos que se salen de la app', () => {
    // Desde la primera entrada hacia atrás.
    expect(saltoSeSaleDeLaApp({ id: 'abc:_r_0_:0' }, -1)).toBe(true);
    // Más atrás de lo que hay.
    expect(saltoSeSaleDeLaApp({ id: 'abc::r0::2' }, -3)).toBe(true);
    // Justo hasta la primera.
    expect(saltoSeSaleDeLaApp({ id: 'abc:_r_0_:1' }, -1)).toBe(false);
    // Hacia delante, recargar y sin número.
    expect(saltoSeSaleDeLaApp({ id: 'abc:0' }, 1)).toBe(false);
    expect(saltoSeSaleDeLaApp({ id: 'abc:0' }, 0)).toBe(false);
    expect(saltoSeSaleDeLaApp({ id: 'abc:0' }, undefined)).toBe(false);
    // Estados que no son del router.
    expect(saltoSeSaleDeLaApp(null, -1)).toBe(false);
    expect(saltoSeSaleDeLaApp({ id: 7 }, -1)).toBe(false);
    expect(saltoSeSaleDeLaApp({ id: 'otra-cosa' }, -1)).toBe(false);
  });
});

// El envoltorio ya instalado.
describe('protegerHistorial', () => {
  // Con un historial de mentira.
  it('deja pasar todo salvo salirse por el principio', () => {
    // El `go` del «navegador».
    const go = jest.fn();
    // El historial.
    const historial = { go, state: { id: 'abc:0' } as unknown };
    // Instalado dos veces: se envuelve una.
    protegerHistorial(historial);
    const envuelto = historial.go;
    protegerHistorial(historial);
    expect(historial.go).toBe(envuelto);
    // Primera entrada: ignorado.
    historial.go(-1);
    expect(go).not.toHaveBeenCalled();
    // Segunda entrada: pasa.
    historial.state = { id: 'abc:1' };
    historial.go(-1);
    expect(go).toHaveBeenLastCalledWith(-1);
    // Sin id: pasa.
    historial.state = null;
    historial.go(-1);
    expect(go).toHaveBeenCalledTimes(2);
    // Hacia delante: pasa.
    historial.state = { id: 'abc:0' };
    historial.go(2);
    expect(go).toHaveBeenLastCalledWith(2);
  });
});

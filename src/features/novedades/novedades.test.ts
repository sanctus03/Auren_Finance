// Pruebas automáticas del aviso de novedades.

// Versión publicada.
import appJson from '../../../app.json';
// Traducción y cambio de idioma.
import { fijarIdioma } from '@/compartido/idioma/traducir';
// Datos de la app.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Datos de ejemplo.
import { crearDatosEjemplo } from '@/datos/datosEjemplo';
// Texto de la copia de seguridad.
import { crearTextoCopia } from '@/features/copia-seguridad/copia';

// Lo que se prueba.
import { useNovedades } from './estado';
import { NOVEDADES, novedadesPendientes, ULTIMA_NOVEDAD, type Novedad } from './novedades';
import { revisarInstalacionNueva } from './useRevisarNovedades';

// Antes de cada prueba: sin marca y sin datos.
beforeEach(() => {
  useNovedades.setState({ vista: null, repasando: false });
  useAlmacen.setState({ ...DATOS_INICIALES });
  fijarIdioma('es');
});

// La lista.
describe('lista de novedades', () => {
  // Obliga a añadir la entrada al subir la versión.
  it('la versión de app.json tiene su entrada, y es la última', () => {
    expect(NOVEDADES[NOVEDADES.length - 1].version).toBe(appJson.expo.version);
  });

  // Números 1, 2, 3...
  it('los números crecen de uno en uno', () => {
    expect(NOVEDADES.map((n) => n.numero)).toEqual(NOVEDADES.map((_, i) => i + 1));
  });

  // Completas y en los dos idiomas.
  it('cada una tiene fecha, título y de 1 a 6 cambios, también en inglés', () => {
    for (const novedad of NOVEDADES) {
      expect(novedad.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      fijarIdioma('es');
      const enEspanol = [novedad.titulo(), ...novedad.cambios()];
      expect(novedad.cambios().length).toBeGreaterThanOrEqual(1); // Un arreglo pequeño puede traer uno solo.
      expect(novedad.cambios().length).toBeLessThanOrEqual(6);
      fijarIdioma('en');
      const enIngles = [novedad.titulo(), ...novedad.cambios()];
      enIngles.forEach((texto, i) => expect(texto).not.toBe(enEspanol[i]));
    }
  });
});

// Qué se enseña.
describe('qué falta por ver', () => {
  // Una lista inventada con tres.
  const lista = [1, 2, 3].map((numero) => ({ numero }) as Novedad);

  // Todas las que falten, la más nueva primero.
  it('salen todas las posteriores a la vista', () => {
    expect(novedadesPendientes(null, lista).map((n) => n.numero)).toEqual([3, 2, 1]);
    expect(novedadesPendientes(1, lista).map((n) => n.numero)).toEqual([3, 2]);
    expect(novedadesPendientes(3, lista)).toEqual([]);
  });

  // Instalación nueva.
  it('una instalación sin datos la da por vista', () => {
    revisarInstalacionNueva();
    expect(useNovedades.getState().vista).toBe(ULTIMA_NOVEDAD);
  });

  // Viene de la 1.7.6.
  it('con datos y sin marca, se enseña; «Entendido» no la vuelve a sacar', () => {
    useAlmacen.setState(crearDatosEjemplo(new Date()));
    revisarInstalacionNueva();
    expect(useNovedades.getState().vista).toBeNull();
    useNovedades.getState().marcarVistas();
    expect(novedadesPendientes(useNovedades.getState().vista)).toEqual([]);
  });

  // Es del dispositivo.
  it('no va en la copia de seguridad ni en los datos', () => {
    useNovedades.getState().marcarVistas();
    expect(crearTextoCopia(useAlmacen.getState(), new Date())).not.toContain('vista');
    expect(useAlmacen.persist.getOptions().partialize?.(useAlmacen.getState())).not.toHaveProperty('vista');
  });
});

// Pruebas automáticas de la migración de datos guardados.

// Secciones básicas del reparto.
import { seccionesBasicas } from '@/features/reparto/tipos';
// Funciones a probar.
import { leerApariencia, migrarDatos, VERSION_DATOS } from './migraciones';
// Diseño de Inicio de siempre (para comparar).
import { DISENO_INICIAL } from '@/features/inicio/diseno';

// Lo que las migraciones a las versiones 5 (app 1.7) y 6 (ojo recordado) añaden a cualquier dato anterior.
const NOVEDADES_17 = { objetivos: [], presupuestos: [], suscripcionesIgnoradas: [], inicio: DISENO_INICIAL, privadoAlAbrir: false, modoPrivado: false, conflictos: [], posiciones: [], precios: {}, transferencias: [] };

// Pruebas de la migración de los datos guardados.
describe('migrarDatos', () => {
  // El reparto antiguo se convierte en secciones y se añade la apariencia.
  it('convierte los datos de la versión 1', () => {
    // Datos tal como los guardaba la versión 1.
    const migrados = migrarDatos({ cuentas: [], reparto: { gasto: 60, ahorro: 30, inversion: 10 }, moneda: 'EUR' }, 1);
    // Reparto en secciones.
    expect(migrados.reparto).toEqual(seccionesBasicas(60, 30, 10));
    // Apariencia automática.
    expect(migrados.apariencia).toBe('sistema');
    // El resto de datos se conserva.
    expect(migrados.moneda).toBe('EUR');
  });
  // Un reparto antiguo dañado se sustituye por el inicial.
  it('usa el reparto inicial si el antiguo no es válido', () => {
    // Reparto que no suma 100.
    const migrados = migrarDatos({ reparto: { gasto: 10, ahorro: 10, inversion: 10 } }, 1);
    // Reparto inicial (70/20/10).
    expect(migrados.reparto).toEqual(seccionesBasicas(70, 20, 10));
  });
  // De la versión 2 a la 3 se añade la lista vacía de categorías propias.
  it('añade las categorías propias a los datos de la versión 2', () => {
    // Datos de la versión 2.
    const datos = { reparto: seccionesBasicas(50, 25, 25), apariencia: 'oscuro' };
    // Se conserva todo y se añade la lista vacía (y el idioma, que llega en la versión 4).
    expect(migrarDatos(datos, 2)).toEqual({ ...datos, categoriasPropias: [], idioma: 'es', ...NOVEDADES_17 });
  });
  // De la versión 3 a la 4 se añade el idioma (se conserva si ya era válido).
  it('añade el idioma a los datos de la versión 3', () => {
    // Datos de la versión 3 sin idioma.
    expect(migrarDatos({ categoriasPropias: [] }, 3)).toEqual({ categoriasPropias: [], idioma: 'es', ...NOVEDADES_17 });
    // Con un idioma válido se respeta.
    expect(migrarDatos({ idioma: 'en' }, 3)).toEqual({ idioma: 'en', ...NOVEDADES_17 });
  });
  // De la versión 4 a la 5 se añaden las novedades de la 1.7 (sin tocar lo que ya hubiera).
  it('añade los objetivos, presupuestos, Inicio y modo privado a los datos de la versión 4', () => {
    // Datos de la versión 4.
    expect(migrarDatos({ idioma: 'es' }, 4)).toEqual({ idioma: 'es', ...NOVEDADES_17 });
    // Un diseño de Inicio con un bloque desconocido se limpia y uno válido se respeta.
    const guardado = { orden: ['nota', 'total', 'raro', 'accesos', 'mes', 'cuentas', 'baldosas'], ocultos: ['baldosas', 'mes'] };
    // Migramos.
    const migrados = migrarDatos({ inicio: guardado, privadoAlAbrir: true }, 4);
    // Se respeta el orden elegido, se quita lo desconocido, el bloque que falta entra en su sitio
    // (los objetivos, tras las cuentas) y el bloque del asistente no se puede ocultar.
    expect(migrados.inicio).toEqual({ orden: ['nota', 'total', 'accesos', 'mes', 'cuentas', 'objetivos', 'baldosas'], ocultos: ['mes'] });
    // Quien abría en privado sigue con las cifras ocultas, y ahora manda el ojo.
    expect(migrados.modoPrivado).toBe(true);
    // La opción queda apagada.
    expect(migrados.privadoAlAbrir).toBe(false);
  });
  // De la versión 5 a la 6 el ojo pasa a guardarse, según lo que se hubiera elegido.
  it.each([true, false])('pasa de la versión 5 a la 6 con «al abrir» = %s', (alAbrir) => {
    // Las cifras empiezan como se abría la app y la opción queda apagada.
    expect(migrarDatos({ privadoAlAbrir: alAbrir }, 5)).toEqual({ privadoAlAbrir: false, modoPrivado: alAbrir, conflictos: [], posiciones: [], precios: {}, transferencias: [] });
  });
  // De la 6 a la 7 (la 2.0) solo se añade la lista de conflictos: nada más cambia.
  it('pasa de la versión 6 a la 7 sin tocar los datos', () => {
    // Datos como los guarda la 1.7.6.
    const datos = { cuentas: [{ id: 'c1', saldo: 100 }], movimientos: [{ id: 'm1', importe: 5 }], privadoAlAbrir: true, modoPrivado: false };
    // Todo igual, más la lista vacía.
    expect(migrarDatos(datos, 6)).toEqual({ ...datos, conflictos: [], posiciones: [], precios: {}, transferencias: [] });
  });
  // De la 5 a la 7 se hacen las dos adaptaciones.
  it('pasa de la versión 5 a la 7 sin perder nada', () => {
    // Datos de la versión 5.
    const datos = { cuentas: [{ id: 'c1', saldo: 100 }], movimientos: [{ id: 'm1', importe: 5 }], privadoAlAbrir: true };
    // El ojo se recuerda y llega la lista.
    expect(migrarDatos(datos, 5)).toEqual({ ...datos, privadoAlAbrir: false, modoPrivado: true, conflictos: [], posiciones: [], precios: {}, transferencias: [] });
  });
  // Quien vuelve a activar la opción en la versión 6 la conserva.
  it('respeta «al abrir» en los datos de la versión 6', () => {
    // Datos ya en la versión 6.
    expect(migrarDatos({ privadoAlAbrir: true, modoPrivado: false }, 6)).toEqual({ privadoAlAbrir: true, modoPrivado: false, conflictos: [], posiciones: [], precios: {}, transferencias: [] });
  });
  // De la 7 a la 8 (carteras) solo se añaden las posiciones y los precios, vacíos.
  it('pasa de la versión 7 a la 8 sin tocar los datos', () => {
    // Datos de la 2.0.
    const datos = { cuentas: [{ id: 'c1', saldo: 100 }], conflictos: [] };
    // Todo igual, más la cartera vacía.
    expect(migrarDatos(datos, 7)).toEqual({ ...datos, posiciones: [], precios: {}, transferencias: [] });
  });
  // De la 8 a la 9 (transferencias) solo se añade la lista, vacía.
  it('pasa de la versión 8 a la 9 sin tocar los datos', () => {
    // Datos de la 2.1.
    const datos = { cuentas: [{ id: 'c1', saldo: 100 }], posiciones: [{ id: 'p1' }], precios: {} };
    // Todo igual, más la lista vacía.
    expect(migrarDatos(datos, 8)).toEqual({ ...datos, transferencias: [] });
    // Algo que no es una lista se sustituye.
    expect(migrarDatos({ transferencias: 'mal' }, 8)).toEqual({ transferencias: [] });
  });
  // Los datos que ya están en la versión actual no se tocan.
  it('no cambia los datos de la versión actual', () => {
    // Datos de la versión actual.
    const datos = { reparto: seccionesBasicas(50, 25, 25), apariencia: 'oscuro', categoriasPropias: [], idioma: 'en', ...NOVEDADES_17 };
    // Se devuelven iguales.
    expect(migrarDatos(datos, VERSION_DATOS)).toEqual(datos);
  });
});

// Pruebas de la lectura de la apariencia.
describe('leerApariencia', () => {
  // Solo se aceptan los valores conocidos.
  it('acepta claro y oscuro y, si no, automático', () => {
    expect(leerApariencia('claro')).toBe('claro'); // Claro.
    expect(leerApariencia('oscuro')).toBe('oscuro'); // Oscuro.
    expect(leerApariencia('morado')).toBe('sistema'); // Desconocido → automático.
    expect(leerApariencia(undefined)).toBe('sistema'); // Sin valor → automático.
  });
});

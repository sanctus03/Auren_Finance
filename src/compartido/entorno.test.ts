// Pruebas automáticas de los nombres de almacenamiento. Si alguna falla, NO cambies la prueba:
// con otro nombre, los datos guardados de los usuarios dejarían de abrirse.

// Almacén de datos.
import { useAlmacen } from '@/datos/almacen';
// Clave de los datos antiguos sin cifrar.
import { CLAVE_DATOS_ANTIGUOS } from '@/features/seguridad/plataforma.web';
// El correo que va al servidor.
import { correoDeCuenta, correoVisible } from '@/features/sincronizacion/correo';
// Lo que se prueba.
import { DROPBOX_PERMITIDO, ES_PRUEBA, NOMBRES } from './entorno';

// Lectura de archivos de Node.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Solo en esta prueba: lee el código con Node.
const { readFileSync } = require('fs') as { readFileSync: (archivo: string, codificacion: 'utf8') => string };

// Sin la variable: la app real.
describe('nombres de la app real', () => {
  it('son exactamente los de siempre (y los de la sincronización, sin «prueba»)', () => {
    expect(ES_PRUEBA).toBe(false);
    expect(DROPBOX_PERMITIDO).toBe(true);
    expect(NOMBRES).toEqual({
      datos: 'cuentas-claras-datos',
      boveda: 'auric-boveda',
      preferencias: 'auric-preferencias',
      efectos: 'auren-efectos',
      novedades: 'auren-novedades',
      nubePkce: 'auric-nube-pkce',
      nubeEstado: 'auric-nube-estado',
      sesion: 'auren-sesion',
      pestana: 'auren-pestana',
      secretoSesion: 'auren-sesion-sync-v1',
      secretoLlave: 'auren-llave-sync-v1',
      secretoEstado: 'auren-estado-sync-v1',
      secretoCopiaPrevia: 'auren-copia-previa-v1',
      secretoFotos: 'auren-fotos-sync-v1',
    });
  });

  it('los usa el código', () => {
    expect(useAlmacen.persist.getOptions().name).toBe('cuentas-claras-datos');
    expect(CLAVE_DATOS_ANTIGUOS).toBe('cuentas-claras-datos');
  });

  it('el service worker conserva su prefijo y app.json su nombre', () => {
    expect(readFileSync('web-app/entorno.js', 'utf8')).toContain("ES_PRUEBA ? 'auren-prueba-' : 'cuentas-claras-'");
    const { expo } = JSON.parse(readFileSync('app.json', 'utf8'));
    expect([expo.name, expo.slug, expo.scheme, expo.ios.bundleIdentifier, expo.android.package]).toEqual([
      'Auren Finance', 'cuentas-claras', 'cuentasclaras', 'com.sanctus03.cuentasclaras', 'com.sanctus03.cuentasclaras',
    ]);
  });
});

// El correo de la cuenta.
describe('correo de la cuenta', () => {
  it('en la app real solo se limpia', () => {
    expect(correoDeCuenta(' Ana@Ejemplo.com ')).toBe('ana@ejemplo.com');
    expect(correoVisible('ana+prueba@ejemplo.com')).toBe('ana+prueba@ejemplo.com');
  });

  it('en la prueba lleva «+prueba» una sola vez y en pantalla no se ve', () => {
    expect(correoDeCuenta(' Ana@Ejemplo.com ', true)).toBe('ana+prueba@ejemplo.com');
    expect(correoDeCuenta('ana+prueba@ejemplo.com', true)).toBe('ana+prueba@ejemplo.com');
    expect(correoVisible('ana+prueba@ejemplo.com', true)).toBe('ana@ejemplo.com');
  });
});

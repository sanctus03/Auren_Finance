// =============================================================================
// PRUEBAS · INVITACIONES
// -----------------------------------------------------------------------------
// El código, cómo se entiende lo escrito, el enlace, la huella (la misma que
// calcula la base de datos) y el aviso cuando el servidor rechaza el alta.
// =============================================================================

// Lo que se prueba.
import { crearCodigoInvitacion, enlaceInvitacion, huellaInvitacion, leerInvitacionDeDireccion, normalizarInvitacion } from './invitaciones';
// Traducción del error del alta.
import { mensajeDeAlta, mensajeDeError } from './sesion';

// Un código de ejemplo.
const CODIGO = 'ABCDE-FGHJK-MNPQR-STVWX';

// Finge la dirección del navegador; devuelve con qué se ha sustituido.
function fingirDireccion(hash: string): jest.Mock {
  // Dirección inventada.
  Object.assign(globalThis, { location: { origin: 'https://ejemplo.test', pathname: '/app/', search: '', hash } });
  // Historial que apunta las llamadas.
  const cambiar = jest.fn();
  Object.assign(globalThis, { history: { state: null, replaceState: cambiar } });
  // Para comprobarlo.
  return cambiar;
}

// Al terminar, sin navegador fingido.
const antes = { location: globalThis.location, history: globalThis.history };
afterEach(() => Object.assign(globalThis, antes));

// El código.
describe('código de invitación', () => {
  // Forma.
  it('son 20 letras de Crockford en grupos de 5 y cada vez distintas', () => {
    expect(crearCodigoInvitacion()).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){3}[0-9A-HJKMNP-TV-Z]{5}$/);
    expect(crearCodigoInvitacion()).not.toBe(crearCodigoInvitacion());
  });

  // Lo escrito a mano.
  it.each([CODIGO, 'abcde fghjk mnpqr stvwx', 'ABCDEFGHJKMNPQRSTVWX', ` https://ejemplo.test/app/#invitacion=${CODIGO} `])('entiende «%s»', (escrito) => {
    expect(normalizarInvitacion(escrito)).toBe(CODIGO);
  });

  // Letras que se confunden.
  it('cambia O por 0, e I y L por 1', () => {
    expect(normalizarInvitacion('OOOOO-IIIII-LLLLL-oil00')).toBe('00000-11111-11111-01100');
  });

  // Lo que no es un código.
  it.each(['', 'ABCDE', `${CODIGO}A`, 'UUUUU-UUUUU-UUUUU-UUUUU'])('rechaza «%s»', (escrito) => {
    expect(normalizarInvitacion(escrito)).toBeNull();
  });

  // La huella: valor obtenido en PostgreSQL con select encode(sha256(convert_to('auren-invitacion-v1|…','UTF8')),'hex').
  it('da la misma huella que la base de datos', async () => {
    expect(await huellaInvitacion(CODIGO)).toBe('487072f70748a26c7fd821c50e7a385296de8cbc990c4804c1b1ef862809c68a');
  });
});

// El enlace.
describe('enlace de invitación', () => {
  // Ida y vuelta.
  it('lleva el código en el fragmento y al leerlo se limpia la dirección', () => {
    fingirDireccion('');
    const enlace = enlaceInvitacion(CODIGO);
    expect(enlace).toContain(`#invitacion=${CODIGO}`);
    const cambiar = fingirDireccion(enlace.slice(enlace.indexOf('#')));
    expect(leerInvitacionDeDireccion()).toBe(CODIGO);
    expect(cambiar).toHaveBeenCalledWith(null, '', '/app/');
    // Solo se entrega una vez.
    fingirDireccion('');
    expect(leerInvitacionDeDireccion()).toBeNull();
  });

  // Los correos de Supabase no son invitaciones.
  it('no confunde un enlace de recuperación con una invitación', () => {
    fingirDireccion('#access_token=x&type=recovery');
    expect(leerInvitacionDeDireccion()).toBeNull();
  });
});

// El aviso del alta.
describe('rechazo del servidor', () => {
  // Como llega de la librería.
  const rechazo = { name: 'AuthRetryableFetchError', status: 500, message: 'Database error saving new user' };

  // En el alta se explica.
  it('en el alta dice que la invitación no vale', () => {
    expect(mensajeDeAlta(rechazo)).toMatch(/^La invitación no vale/);
    expect(mensajeDeAlta({ status: 500, code: 'unexpected_failure', message: 'x' })).toMatch(/^La invitación no vale/);
  });

  // Fuera del alta no, y sin red tampoco.
  it('solo en el alta, y sin confundirlo con la falta de conexión', () => {
    expect(mensajeDeError(rechazo)).not.toMatch(/invitación/);
    expect(mensajeDeAlta({ name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' })).toMatch(/No hay conexión/);
  });
});

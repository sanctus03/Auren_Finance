// =============================================================================
// PRUEBAS · LO QUE TRAE LA DIRECCIÓN
// -----------------------------------------------------------------------------
// Invitación y enlaces de correo: se recogen al cargar o con la app abierta, se
// quitan de la dirección y se entregan una sola vez. Lo ajeno no se toca.
// =============================================================================

// Lo que exporta el módulo.
type Modulo = typeof import('./direccionEntrada');

// Navegador fingido como estaba antes.
const antes = { location: globalThis.location, history: globalThis.history, window: globalThis.window };
// Al terminar, se restaura.
afterEach(() => Object.assign(globalThis, antes));

// Carga el módulo de cero con ese fragmento en la dirección.
function abrirCon(hash: string) {
  // Dirección inventada.
  const direccion = { pathname: '/app/', search: '?a=1', hash };
  // Al sustituir la dirección, el fragmento desaparece.
  const cambiar = jest.fn(() => void (direccion.hash = ''));
  // Para lanzar «popstate» a mano.
  let alCambiar = () => {};
  // Navegador fingido.
  Object.assign(globalThis, {
    location: direccion, // Dirección.
    history: { state: null, replaceState: cambiar }, // Historial.
    window: { addEventListener: (_: string, funcion: () => void) => (alCambiar = funcion) }, // Avisos.
  });
  // El módulo, recién cargado.
  let modulo!: Modulo;
  jest.isolateModules(() => (modulo = jest.requireActual<Modulo>('./direccionEntrada')));
  // Abre otro enlace con la app ya abierta.
  const pegar = (nuevo: string) => {
    direccion.hash = nuevo;
    alCambiar();
  };
  // Lo necesario para comprobar.
  return { ...modulo, direccion, cambiar, pegar };
}

// Enlaces de correo.
describe('enlace de un correo', () => {
  // Se limpia al cargar, antes de que nadie lo pida.
  it.each(['#access_token=x&refresh_token=y&type=recovery', '#access_token=x&type=signup', '#error=a&error_description=Caducado'])('recoge «%s» y lo entrega una vez', (hash) => {
    const app = abrirCon(hash);
    expect(app.direccion.hash).toBe('');
    expect(app.cambiar).toHaveBeenCalledWith(null, '', '/app/?a=1');
    expect(app.tomarInvitacionDeDireccion()).toBeNull();
    expect(app.tomarEnlaceDeCorreo()?.toString()).toBe(new URLSearchParams(hash.slice(1)).toString());
    expect(app.tomarEnlaceDeCorreo()).toBeNull();
  });

  // Con la app abierta.
  it('lo recoge también con la app ya abierta', () => {
    const app = abrirCon('');
    app.pegar('#access_token=x&type=recovery');
    expect(app.direccion.hash).toBe('');
    expect(app.tomarEnlaceDeCorreo()?.get('access_token')).toBe('x');
  });
});

// La invitación.
describe('invitación', () => {
  // Por separado y una vez.
  it('se entrega aparte del enlace de correo y una sola vez', () => {
    const app = abrirCon('#invitacion=ABC');
    expect(app.direccion.hash).toBe('');
    expect(app.tomarEnlaceDeCorreo()).toBeNull();
    expect(app.tomarInvitacionDeDireccion()).toBe('ABC');
    expect(app.tomarInvitacionDeDireccion()).toBeNull();
  });
});

// Lo demás.
describe('otros fragmentos', () => {
  // No se tocan.
  it.each(['', '#seccion', '#a=1'])('deja «%s» como está', (hash) => {
    const app = abrirCon(hash);
    expect(app.tomarEnlaceDeCorreo()).toBeNull();
    expect(app.tomarInvitacionDeDireccion()).toBeNull();
    expect(app.cambiar).not.toHaveBeenCalled();
  });
});

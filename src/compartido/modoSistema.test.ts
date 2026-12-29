// =============================================================================
// PRUEBAS DEL MODO CLARO U OSCURO DEL MÓVIL
// -----------------------------------------------------------------------------
// Sin pantallas: se simulan Appearance, la página y la ventana del navegador.
// =============================================================================

// El módulo que se prueba (solo su forma; se carga de nuevo en cada prueba).
type Modulo = typeof import('./modoSistema');

// Lo que "dice el móvil" en cada momento.
let esquema: 'light' | 'dark' | null = 'light';
// Escuchas registradas en Appearance, en la página y en la ventana.
let escuchas: Record<string, () => void> = {};
// Módulo recién cargado.
let modo: Modulo;

// Antes de cada prueba se empieza de cero.
beforeEach(() => {
  esquema = 'light'; // El móvil empieza en claro.
  escuchas = {}; // Sin escuchas.
  jest.resetModules(); // Olvida el valor guardado por la prueba anterior.
  // react-native mínimo: la app en la web.
  jest.doMock('react-native', () => ({
    Platform: { OS: 'web' }, // Web.
    Appearance: {
      getColorScheme: () => esquema, // Valor actual.
      addChangeListener: (f: () => void) => { escuchas.appearance = f; }, // Guarda la escucha.
    },
  }));
  // Guarda cada escucha del navegador por el nombre del aviso.
  const addEventListener = (aviso: string, f: () => void) => { escuchas[aviso] = f; };
  // Página y ventana falsas.
  Object.assign(globalThis, { document: { addEventListener } });
  Object.assign(window, { addEventListener });
  // Cargamos el módulo ya con las simulaciones.
  modo = jest.requireActual('./modoSistema');
});

// El aviso normal del móvil actualiza el valor y avisa.
test('avisa cuando Appearance notifica un cambio', () => {
  const avisar = jest.fn(); // Oyente falso.
  modo.suscribirModoSistema(avisar); // Lo apuntamos.
  esquema = 'dark'; // Cambia el móvil...
  escuchas.appearance(); // ...y avisa.
  expect(avisar).toHaveBeenCalledTimes(1); // Un aviso.
  expect(modo.leerModoSistema()).toBe('dark'); // Valor nuevo.
});

// Al volver a la app se relee aunque el móvil no haya avisado.
test.each(['visibilitychange', 'pageshow'])('relee al recibir %s', (aviso) => {
  const avisar = jest.fn(); // Oyente falso.
  modo.suscribirModoSistema(avisar); // Lo apuntamos.
  esquema = 'dark'; // Cambia sin aviso de Appearance.
  escuchas[aviso](); // Se vuelve a la app.
  expect(avisar).toHaveBeenCalledTimes(1); // Un aviso.
  expect(modo.leerModoSistema()).toBe('dark'); // Valor nuevo.
});

// Una suscripción posterior ve el valor ya actualizado (pestaña que vuelve a verse).
test('el valor se mantiene al día sin nadie suscrito', () => {
  modo.suscribirModoSistema(jest.fn())(); // Se apunta y se borra.
  esquema = 'dark'; // Cambia el móvil...
  escuchas.appearance(); // ...con la pestaña oculta.
  expect(modo.leerModoSistema()).toBe('dark'); // Al volver se lee oscuro.
});

// Si no cambia nada, no hay avisos (null cuenta como claro).
test('no avisa si el valor no cambia', () => {
  const avisar = jest.fn(); // Oyente falso.
  modo.suscribirModoSistema(avisar); // Lo apuntamos.
  modo.releerModoSistema(); // Mismo valor.
  esquema = null; // Sin preferencia: sigue siendo claro.
  escuchas.appearance(); // Aviso del móvil.
  expect(avisar).not.toHaveBeenCalled(); // Silencio.
});

// Darse de baja deja de avisar.
test('no avisa a quien se ha dado de baja', () => {
  const avisar = jest.fn(); // Oyente falso.
  const baja = modo.suscribirModoSistema(avisar); // Lo apuntamos.
  baja(); // Y lo borramos.
  esquema = 'dark'; // Cambia el móvil.
  escuchas.appearance(); // Aviso.
  expect(avisar).not.toHaveBeenCalled(); // Silencio.
});

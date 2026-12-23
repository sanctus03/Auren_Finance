// =============================================================================
// PRUEBA · CLIENTE DE SUPABASE SIN CONEXIÓN
// -----------------------------------------------------------------------------
// Sin internet, cada petición tiene que fallar al primer intento: los
// reintentos los lleva el planificador. Si la librería reintentara por su
// cuenta, la cabecera diría «Subiendo…» varios segundos sin poder subir nada.
// =============================================================================

// Lo que se prueba.
import { obtenerCliente } from './cliente';

// Bóveda de mentira: desbloqueada y sin sesión guardada.
jest.mock('@/features/seguridad/boveda', () => ({
  CLAVES: { sesionSync: 'sesionSync' }, // Nombre del secreto.
  esperarLlave: async () => undefined, // Sin esperas.
  leerSecreto: async () => null, // Nada guardado.
  olvidarSecreto: async () => undefined, // Nada que borrar.
  recordarSecreto: async () => undefined, // Nada que guardar.
}));

// Sin red.
describe('cliente sin conexión', () => {
  // La función de red de verdad.
  const original = globalThis.fetch;
  // Se deja como estaba.
  afterAll(() => {
    globalThis.fetch = original;
  });

  // Un solo intento.
  it('no reintenta por su cuenta las lecturas', async () => {
    // Red caída.
    const red = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    globalThis.fetch = red;
    // Una lectura cualquiera.
    const { error } = await obtenerCliente().from('avisos').select('ultimo');
    // Falla enseguida y con un solo intento.
    expect(error).toBeTruthy();
    expect(red).toHaveBeenCalledTimes(1);
  }, 4000);
});

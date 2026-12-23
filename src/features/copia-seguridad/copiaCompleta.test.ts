// =============================================================================
// PRUEBAS · LOS TRES CAMINOS DE LA COPIA
// -----------------------------------------------------------------------------
// La copia de Ajustes, la automática de Dropbox y la previa a la primera
// sincronización tienen que llevar las mismas fotos y el mismo contenido.
// Se prueba el cableado de verdad de cada una (con el motor de Dropbox espiado).
// =============================================================================

// Almacén de datos.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Bóveda en memoria.
import { baseDatos } from '@/features/seguridad/baseDatosLocal';
import { CLAVES, fijarLlave, leerSecreto, recordarSecreto } from '@/features/seguridad/boveda';
import { generarLlaveDatos } from '@/features/seguridad/cifrado';
// Fotos inventadas.
import { guardarTickets } from '@/features/tickets/almacenTickets';
import { jpegDePrueba } from '@/features/tickets/jpegDePrueba';
// La unión de la copia automática con la app.
import { iniciarCopiaNube } from '@/features/copia-nube/copiaAutomatica';
// Copia previa.
import { guardarCopiaPrevia } from '@/features/sincronizacion/copiaPrevia';
// Motor de la copia automática (lo que recibe de la app).
import type { DependenciasMotor } from '@/features/copia-nube/motor';

// Lo que se prueba.
import { leerCopia, leerCopiaSinCifrar } from './copia';
import { crearCopiaCifradaCompleta } from './copiaCompleta';

// Se finge la web con cifrado (así hay fotos y copia en la nube). Se hace al cargar la plataforma,
// antes de que los demás módulos miren dónde están.
jest.mock('@/features/seguridad/plataforma', () => {
  jest.requireActual<typeof import('react-native')>('react-native').Platform.OS = 'web';
  Object.assign(globalThis, { window: { location: { search: '' } }, document: { addEventListener: () => undefined } });
  return { SEGURIDAD_DISPONIBLE: true, CLAVE_DATOS_ANTIGUOS: 'sin-uso' };
});

// Lo que la app le pasa al motor de Dropbox.
const mockDependencias: DependenciasMotor[] = [];

// El motor se sustituye por uno que solo apunta lo que recibe.
jest.mock('@/features/copia-nube/motor', () => ({
  ...jest.requireActual<object>('@/features/copia-nube/motor'),
  crearMotor: (dependencias: DependenciasMotor) => {
    mockDependencias.push(dependencias);
    return { estado: () => ({}), subirYa: async () => undefined, avisarCambio: () => undefined, detener: () => undefined };
  },
}));

// PBKDF2 tarda: más tiempo.
jest.setTimeout(60_000);

// Contraseña de las copias.
const CONTRASENA = 'caballo-correcto-pila';
// Momento fijo.
const AHORA = new Date('2026-12-20T10:00:00Z');
// Un gasto inventado con fotos.
const movimiento = (id: string, tickets: string[]) => ({ id, tipo: 'gasto' as const, importe: 5, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: null, nota: '', recurrenteId: null, tickets });

// Arranca la copia automática como en la web y devuelve lo que le da al motor.
async function cableadoAutomatico(): Promise<DependenciasMotor> {
  // Con una sesión de Dropbox guardada.
  await recordarSecreto(CLAVES.sesionNube, JSON.stringify({ tokenRenovacion: 'x' }));
  iniciarCopiaNube();
  // El arranque va por detrás.
  for (let i = 0; i < 100 && mockDependencias.length === 0; i++) await new Promise((resolver) => setTimeout(resolver, 10));
  return mockDependencias[0];
}

// Ajustes, Dropbox y copia previa.
it('las tres copias llevan las mismas fotos y el mismo contenido', async () => {
  await baseDatos.borrarTodo();
  fijarLlave(await generarLlaveDatos());
  // Dos fotos usadas (una repetida), una que falta y una que nadie usa.
  await guardarTickets(['foto-1', 'foto-2', 'foto-suelta'].map((id) => ({ id, bytes: jpegDePrueba(800, 600, id) })));
  useAlmacen.setState({ ...DATOS_INICIALES, movimientos: [movimiento('m1', ['foto-1', 'foto-2']), movimiento('m2', ['foto-2', 'foto-falta'])] });

  // Ajustes (y la pantalla de entrada).
  const manual = await leerCopia(await crearCopiaCifradaCompleta(AHORA, CONTRASENA), CONTRASENA);
  // Dropbox: con lo que la app le da al motor, el motor de verdad sube la copia.
  const dependencias = await cableadoAutomatico();
  const { crearMotor } = jest.requireActual<typeof import('@/features/copia-nube/motor')>('@/features/copia-nube/motor');
  let subido = '';
  await crearMotor({
    ...dependencias,
    destino: { subir: async (_ruta, texto) => void (subido = texto), listar: async () => [], borrar: async () => undefined },
    leerContrasena: async () => CONTRASENA,
    ahora: () => AHORA,
    alCambiarEstado: undefined,
  }).forzarSubida();
  const automatica = await leerCopia(subido, CONTRASENA);
  // Copia previa.
  await guardarCopiaPrevia(AHORA);
  const previa = leerCopiaSinCifrar((await leerSecreto(CLAVES.copiaPrevia)) as string);

  expect(manual.adjuntos.map((a) => a.id)).toEqual(['foto-1', 'foto-2']);
  expect(automatica).toEqual(manual);
  expect(previa).toEqual(manual);
});

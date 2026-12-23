// =============================================================================
// PRUEBAS · LOS TEXTOS DEL CIFRADO NO CAMBIAN
// -----------------------------------------------------------------------------
// Cada bloque cifrado va atado a un texto ('auren-sync-v1|...'). Si cambia un
// byte, lo ya guardado no se puede leer. Aquí están escritos a mano.
// =============================================================================

// Bóveda en memoria.
import { baseDatos } from '@/features/seguridad/baseDatosLocal';
import { fijarLlave } from '@/features/seguridad/boveda';
import { deBase64, descifrarBytes, descifrarTexto, generarLlaveDatos } from '@/features/seguridad/cifrado';
// Una foto en este dispositivo.
import { guardarTickets } from '@/features/tickets/almacenTickets';
import { jpegDePrueba } from '@/features/tickets/jpegDePrueba';

// Lo que se prueba.
import { crearCifrador } from './cifradoSync';
import { crearSyncFotos } from './fotos';
import { derivarDeContrasena, envolverConContrasena } from './llaves';
import type { DatosSincronizables } from './tipos';

// PBKDF2 tarda: más tiempo.
jest.setTimeout(60_000);

// Registros: usuario, id opaco y versión.
it('registro', async () => {
  const llave = await generarLlaveDatos();
  const cifrador = await crearCifrador(llave, 'u1');
  const cifrado = await cifrador.cifrar({ tipo: 'ajuste', id: 'moneda', orden: 1, dispositivo: 'x', datos: null }, 'opaco', 3);
  const [iv, datos] = cifrado.split('.');
  await expect(descifrarTexto(llave, { iv: deBase64(iv), datos: deBase64(datos) }, 'auren-sync-v1|registro|u1|opaco|3')).resolves.toContain('moneda');
});

// Fotos: usuario e id opaco.
it('foto', async () => {
  await baseDatos.borrarTodo();
  fijarLlave(await generarLlaveDatos());
  await guardarTickets([{ id: 'foto-1', bytes: jpegDePrueba() }]);
  const llave = await generarLlaveDatos();
  let subida = new Uint8Array(0);
  const fotos = crearSyncFotos({
    usuarioId: 'u1',
    llave,
    idOpaco: async () => 'opaco',
    nube: { subir: async (_id, bytes) => void (subida = new Uint8Array(bytes)), bajar: async () => null, borrar: async () => undefined },
    datos: () => ({ movimientos: [{ tickets: ['foto-1'] }], conflictos: [] }) as unknown as DatosSincronizables,
    alDia: async () => true,
  });
  await fotos.revisar();
  await expect(descifrarBytes(llave, { iv: subida.slice(0, 12), datos: subida.slice(12) }, 'auren-sync-v1|foto|u1|opaco')).resolves.toEqual(jpegDePrueba());
});

// Llave de datos envuelta: usuario y tipo.
it('llave envuelta', async () => {
  const envoltura = await generarLlaveDatos();
  const guardada = await envolverConContrasena(envoltura, await generarLlaveDatos(), 'u1');
  await expect(descifrarBytes(envoltura, { iv: deBase64(guardada.iv), datos: deBase64(guardada.datos) }, 'auren-sync-v1|llave|u1|contrasena')).resolves.toHaveLength(32);
});

// La sal sale de 'auren-sync-v1|correo': la contraseña del servidor es un valor fijo.
it('sal de la contraseña', async () => {
  const { acceso } = await derivarDeContrasena('Ana@Ejemplo.test', 'caballo-correcto-pila');
  expect(acceso).toBe('bKNh_67t8GsGjyNBHs8SV334pLi_K9m_nP9RQ1zMrwM');
});

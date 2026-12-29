// =============================================================================
// PRUEBAS · FOTOS DE LOS TICKETS ENTRE DISPOSITIVOS
// -----------------------------------------------------------------------------
// Con un cubo de fotos falso (en memoria) y el cifrado y la bóveda de verdad:
// subir, bajar, foto que llega después, borrar, no borrar la ajena, conflicto
// pendiente, sin conexión, foto manipulada y recuento al cerrar sesión.
// "Otro dispositivo" = vaciar las fotos y la lista de fotos de este.
// =============================================================================

// Almacén de datos.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Base de datos en memoria y bóveda.
import { baseDatos } from '@/features/seguridad/baseDatosLocal';
import { CLAVES, enCola, fijarLlave, leerSecreto, olvidarSecreto } from '@/features/seguridad/boveda';
import { generarLlaveDatos } from '@/features/seguridad/cifrado';
// Fotos locales.
import { borrarTickets, guardarTickets, idsTicketsGuardados, leerTicket } from '@/features/tickets/almacenTickets';
import { jpegDePrueba } from '@/features/tickets/jpegDePrueba';
import { limpiarTicketsHuerfanos, vigilarTickets } from '@/features/tickets/sincronizar';

// Lo que se prueba.
import { contarFotosSinSubir, crearSyncFotos, type NubeFotos } from './fotos';
// Tipos.
import { ErrorSinConexion, ErrorSync, type Conflicto, type DatosSincronizables } from './tipos';

// Una foto inventada.
const FOTO = jpegDePrueba(800, 600, 'TICKET-INVENTADO');

// Cubo falso.
const nube = {
  archivos: new Map<string, Uint8Array>(), // Contenido por nombre.
  caida: false, // ¿Sin internet?
};
// Falla si no hay red.
const red = () => {
  if (nube.caida) throw new ErrorSinConexion('sin red');
};
// Sus operaciones.
const cubo: NubeFotos = {
  subir: async (id, bytes) => (red(), void (nube.archivos.has(id) || nube.archivos.set(id, bytes))),
  bajar: async (id) => (red(), nube.archivos.get(id) ?? null),
  borrar: async (ids) => (red(), ids.forEach((id) => nube.archivos.delete(id))),
};

// ¿Está todo sincronizado? (lo decide cada prueba).
let alDia = true;
// Llave de datos del usuario.
let llave: CryptoKey;

// Datos actuales.
const datos = () => useAlmacen.getState() as unknown as DatosSincronizables;
// Una sincronización de fotos nueva (como al abrir la app).
const abrir = () => crearSyncFotos({ usuarioId: 'u1', llave, idOpaco: async (c) => `opaco-${c}`, nube: cubo, datos, alDia: async () => alDia });

// Un movimiento inventado con fotos.
const movimiento = (id: string, tickets: string[]) => ({ id, tipo: 'gasto' as const, importe: 5, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: null, nota: '', recurrenteId: null, tickets });
// Un conflicto que guarda un movimiento con fotos.
const conflicto = (tickets: string[]): Conflicto => ({ id: 'x', clase: 'borrado', tipo: 'movimiento', registroId: 'm1', campos: [], aplicada: { dispositivo: 'A', datos: null }, descartada: { dispositivo: 'B', datos: { ...movimiento('m1', tickets) } }, fecha: '2026-12-01T00:00:00Z' });

// Una revisión completa, con sus bajadas.
async function ciclo(sync = abrir()): Promise<void> {
  await sync.revisar();
  await sync.esperarBajadas();
  await enCola(async () => undefined);
}

// Convierte este dispositivo en otro, sin fotos.
async function otroDispositivo(): Promise<void> {
  await borrarTickets(await idsTicketsGuardados());
  await olvidarSecreto(CLAVES.fotosSync);
}

// Deja de vigilar al acabar cada prueba.
let dejar: () => void;

// Todo vacío.
beforeEach(async () => {
  await baseDatos.borrarTodo();
  fijarLlave(await generarLlaveDatos());
  llave = await generarLlaveDatos();
  useAlmacen.setState({ ...DATOS_INICIALES });
  nube.archivos.clear();
  nube.caida = false;
  alDia = true;
  dejar = vigilarTickets();
});
afterEach(() => dejar());

// Apunta un movimiento con una foto en este dispositivo.
async function conFoto(id = 'foto-1'): Promise<void> {
  await guardarTickets([{ id, bytes: FOTO }]);
  useAlmacen.setState({ movimientos: [movimiento('m1', [id])] });
}

describe('fotos de tickets', () => {
  it('sube cifrada y otro dispositivo la baja igual', async () => {
    await conFoto();
    await ciclo();
    const subida = nube.archivos.get('opaco-foto:foto-1')!;
    expect(String.fromCharCode(...subida)).not.toContain('INVENTADO');
    await otroDispositivo();
    await ciclo();
    await expect(leerTicket('foto-1')).resolves.toEqual(FOTO);
  });

  it('una foto que llega después se baja en el ciclo siguiente', async () => {
    await conFoto();
    await ciclo();
    const guardada = new Map(nube.archivos);
    await otroDispositivo();
    nube.archivos.clear();
    const sync = abrir();
    await ciclo(sync);
    await expect(leerTicket('foto-1')).resolves.toBeNull();
    await expect(sync.descargar('foto-1')).resolves.toBe('no-esta');
    guardada.forEach((v, k) => nube.archivos.set(k, v));
    await ciclo(sync);
    await expect(leerTicket('foto-1')).resolves.toEqual(FOTO);
  });

  it('borra de la nube solo cuando el borrado ya está sincronizado, también tras reabrir', async () => {
    await conFoto();
    await ciclo();
    alDia = false;
    useAlmacen.setState({ movimientos: [] });
    await ciclo();
    expect(nube.archivos.size).toBe(1);
    alDia = true;
    await ciclo();
    expect(nube.archivos.size).toBe(0);
    await expect(idsTicketsGuardados()).resolves.toEqual([]);
  });

  it('no borra una foto que nunca ha visto en un movimiento', async () => {
    nube.archivos.set('opaco-foto:ajena', new Uint8Array([1, 2, 3]));
    await conFoto();
    await ciclo();
    useAlmacen.setState({ movimientos: [] });
    await ciclo();
    expect([...nube.archivos.keys()]).toEqual(['opaco-foto:ajena']);
  });

  it('un conflicto pendiente conserva la foto aquí y en la nube hasta resolverlo', async () => {
    await conFoto();
    await ciclo();
    useAlmacen.setState({ movimientos: [], conflictos: [conflicto(['foto-1'])] });
    await ciclo();
    await limpiarTicketsHuerfanos(true);
    expect(nube.archivos.size).toBe(1);
    await expect(leerTicket('foto-1')).resolves.toEqual(FOTO);
    useAlmacen.setState({ conflictos: [] });
    await ciclo();
    expect(nube.archivos.size).toBe(0);
    await expect(idsTicketsGuardados()).resolves.toEqual([]);
  });

  it('si otro dispositivo la borró, se vuelve a subir al quedar en un conflicto', async () => {
    await conFoto();
    await ciclo();
    nube.archivos.clear();
    useAlmacen.setState({ movimientos: [], conflictos: [conflicto(['foto-1'])] });
    await ciclo();
    expect(nube.archivos.size).toBe(1);
  });

  it('sin conexión no falla, cuenta la foto como pendiente y la sube al volver', async () => {
    nube.caida = true;
    await conFoto();
    const sync = abrir();
    await ciclo(sync);
    await expect(contarFotosSinSubir('u1', datos())).resolves.toBe(1);
    await borrarTickets(['foto-1']);
    await expect(sync.descargar('foto-1')).resolves.toBe('sin-conexion');
    await guardarTickets([{ id: 'foto-1', bytes: FOTO }]);
    nube.caida = false;
    await ciclo(sync);
    await expect(contarFotosSinSubir('u1', datos())).resolves.toBe(0);
    expect(nube.archivos.size).toBe(1);
  });

  it('si el servidor la rechaza (sin sitio), queda pendiente con un intento por revisión', async () => { // Rechazo de la regla.
    // La regla del almacén dice que no.
    const subir = jest.spyOn(cubo, 'subir').mockRejectedValue(new ErrorSync('servidor', 'row-level security')); // Subida que siempre falla.
    await conFoto(); // Una foto pendiente.
    const sync = abrir(); // Sincronización de fotos.
    await ciclo(sync); // Una revisión.
    expect(subir).toHaveBeenCalledTimes(1); // Sin reintentos seguidos.
    await expect(contarFotosSinSubir('u1', datos())).resolves.toBe(1); // Sigue pendiente.
    await expect(leerTicket('foto-1')).resolves.toEqual(FOTO); // Y sigue aquí.
    subir.mockRestore(); // Cubo como estaba.
  });

  it('rechaza una foto manipulada o cambiada de sitio', async () => {
    await conFoto();
    await ciclo();
    const buena = nube.archivos.get('opaco-foto:foto-1')!;
    await otroDispositivo();
    const mala = buena.slice();
    mala[mala.length - 1] ^= 1;
    nube.archivos.set('opaco-foto:foto-1', mala);
    await expect(abrir().descargar('foto-1')).resolves.toBe('error');
    nube.archivos.set('opaco-foto:foto-2', buena);
    useAlmacen.setState({ movimientos: [movimiento('m1', ['foto-2'])] });
    await expect(abrir().descargar('foto-2')).resolves.toBe('error');
    await expect(idsTicketsGuardados()).resolves.toEqual([]);
  });

  it('detenida no sube ni escribe su lista', async () => {
    await conFoto();
    const sync = abrir();
    sync.detener();
    await ciclo(sync);
    expect(nube.archivos.size).toBe(0);
    await expect(leerSecreto(CLAVES.fotosSync)).resolves.toBeNull();
  });
});

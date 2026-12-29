// =============================================================================
// PRUEBAS · SESIÓN
// -----------------------------------------------------------------------------
// Con un Supabase falso (cuentas en memoria) y un servidor en memoria, pero con
// el cifrado, la bóveda, el motor y el controlador de verdad: crear la cuenta,
// entrar, recuperar la contraseña, otra cuenta, primera sincronización, cerrar
// sesión con cambios sin subir y sesión cerrada por el servidor.
// =============================================================================

// Almacén de datos.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Base de datos en memoria y bóveda.
import { baseDatos } from '@/features/seguridad/baseDatosLocal';
import { CLAVES, fijarLlave, leerSecreto, olvidarLlave, recordarSecreto } from '@/features/seguridad/boveda';
import { generarLlaveDatos } from '@/features/seguridad/cifrado';

// Fotos de los tickets.
import { guardarTickets, idsTicketsGuardados } from '@/features/tickets/almacenTickets';
import { jpegDePrueba } from '@/features/tickets/jpegDePrueba';
// Estado que ven las pantallas.
import { useSync } from './estadoSync';
// Controlador.
import { detenerSync, sincronizarAhora } from './controlador';
// Lo que se prueba.
import { contarPendientes, useSesion } from './sesion';

// -----------------------------------------------------------------------------
// Supabase falso
// -----------------------------------------------------------------------------
// Todo lo que "hay en internet".
const mockNube = {
  usuarios: new Map<string, { id: string; email: string; password: string }>(), // Cuentas por correo.
  llaves: new Map<string, unknown>(), // Llaves envueltas por usuario.
  servidores: new Map<string, unknown>(), // Registros por usuario.
  sesion: null as { user: { id: string; email: string } } | null, // Sesión de este dispositivo.
  aviso: null as ((evento: string) => void) | null, // Quién escucha la sesión.
  caido: false, // ¿Sin internet?
  fotosCaidas: false, // ¿Fallan solo las subidas de fotos?
  enviado: [] as string[], // Contraseñas que ha recibido el servidor.
  fotos: new Map<string, Uint8Array>(), // Archivos de fotos.
  validas: new Set<string>(), // Invitaciones sin usar.
};

// Cliente falso.
jest.mock('./cliente', () => ({
  obtenerCliente: () => ({
    auth: {
      onAuthStateChange: (aviso: (evento: string) => void) => {
        mockNube.aviso = aviso;
      },
      signUp: async ({ email, password, options }: { email: string; password: string; options: { data: { invitacion: string } } }) => {
        mockNube.enviado.push(password);
        if (mockNube.usuarios.has(email)) return { data: {}, error: { code: 'user_already_exists' } };
        // Como la base de datos: sin invitación válida, el alta falla entera (así lo presenta la librería).
        if (!mockNube.validas.delete(options.data.invitacion)) return { data: {}, error: { name: 'AuthRetryableFetchError', status: 500, message: 'Database error saving new user' } };
        const usuario = { id: `u-${mockNube.usuarios.size + 1}`, email, password };
        mockNube.usuarios.set(email, usuario);
        mockNube.sesion = { user: usuario };
        return { data: { user: usuario, session: mockNube.sesion }, error: null };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        mockNube.enviado.push(password);
        const usuario = mockNube.usuarios.get(email);
        if (!usuario || usuario.password !== password) return { data: { user: null }, error: { code: 'invalid_credentials' } };
        mockNube.sesion = { user: usuario };
        return { data: { user: usuario }, error: null };
      },
      updateUser: async ({ password }: { password: string }) => {
        const usuario = mockNube.usuarios.get(mockNube.sesion?.user.email ?? '');
        if (usuario) usuario.password = password;
        return { error: null };
      },
      resetPasswordForEmail: async () => ({ error: null }),
      getSession: async () => ({ data: { session: mockNube.sesion }, error: null }),
      getUser: async () => ({ error: null }),
      setSession: async () => ({ data: { user: mockNube.sesion?.user ?? null }, error: null }),
      signOut: async () => {
        mockNube.sesion = null;
        return { error: null };
      },
      startAutoRefresh: async () => undefined,
      stopAutoRefresh: async () => undefined,
    },
  }),
}));

// Servidor falso: las mismas reglas, en memoria.
jest.mock('./servidor', () => {
  const { ServidorEnMemoria } = jest.requireActual<typeof import('./servidorEnMemoria')>('./servidorEnMemoria');
  const usuario = () => mockNube.sesion?.user.id ?? '';
  const red = () => {
    if (mockNube.caido) throw new (jest.requireActual<typeof import('./tipos')>('./tipos').ErrorSinConexion)('sin red');
  };
  return {
    crearServidor: () => {
      const id = usuario();
      if (!mockNube.servidores.has(id)) mockNube.servidores.set(id, new ServidorEnMemoria());
      const real = mockNube.servidores.get(id) as InstanceType<typeof ServidorEnMemoria>;
      return {
        bajar: async (cursor: number, limite: number) => (red(), real.bajar(cursor, limite)),
        ultimo: async () => (red(), real.ultimo()),
        subir: async (cambios: Parameters<typeof real.subir>[0]) => (red(), real.subir(cambios)),
      };
    },
    escucharAvisos: () => () => undefined,
    rutaFoto: (id: string, opaco: string) => `${id}/${opaco}`,
    subirFoto: async (_cliente: unknown, ruta: string, bytes: Uint8Array) => {
      red();
      if (mockNube.fotosCaidas) throw new Error('cubo lleno'); // Solo fallan las fotos.
      mockNube.fotos.set(ruta, bytes);
    },
    bajarFoto: async (_cliente: unknown, ruta: string) => (red(), mockNube.fotos.get(ruta) ?? null),
    borrarFotos: async (_cliente: unknown, rutas: string[]) => (red(), rutas.forEach((ruta) => mockNube.fotos.delete(ruta))),
    leerLlaves: async () => mockNube.llaves.get(usuario()) ?? null,
    crearLlaves: async (_cliente: unknown, llaves: unknown) => {
      mockNube.llaves.set(usuario(), llaves);
      return { llaves, creadas: true };
    },
    cambiarEnvolturaContrasena: async (_cliente: unknown, id: string, envoltura: unknown) => {
      mockNube.llaves.set(id, { ...(mockNube.llaves.get(id) as object), envolturaContrasena: envoltura });
    },
  };
});

// PBKDF2 con 600.000 vueltas tarda: más tiempo.
jest.setTimeout(60_000);

// Cuenta de las pruebas.
const CORREO = 'ana@ejemplo.test';
const CONTRASENA = 'caballo-correcto-pila';

// Dos invitaciones que el Supabase falso da por buenas.
const INVITACION = 'ABCDE-FGHJK-MNPQR-STVWX';
const OTRA_INVITACION = '00000-11111-22222-33333';

// Atajo a la sesión.
const sesion = () => useSesion.getState();

// Una cuenta inventada.
const CUENTA = { id: 'c1', nombre: 'Nómina', banco: '', tipo: 'corriente' as const, saldo: 1000, color: '#000' };

// Crea la cuenta y pasa la pantalla del código.
async function estrenar(correo = CORREO): Promise<string> {
  expect(await sesion().crearCuenta(correo, CONTRASENA, INVITACION)).toBeNull();
  const codigo = useSesion.getState().codigo as string;
  await sesion().confirmarCodigoGuardado();
  return codigo;
}

// Antes de cada prueba: todo vacío y la app desbloqueada.
beforeEach(async () => {
  detenerSync();
  await baseDatos.borrarTodo();
  olvidarLlave();
  fijarLlave(await generarLlaveDatos());
  useAlmacen.setState({ ...DATOS_INICIALES });
  mockNube.usuarios.clear();
  mockNube.llaves.clear();
  mockNube.servidores.clear();
  mockNube.sesion = null;
  mockNube.caido = false;
  mockNube.fotosCaidas = false;
  mockNube.enviado = [];
  mockNube.fotos.clear();
  mockNube.validas = new Set([INVITACION, OTRA_INVITACION]);
  useSesion.setState({ estado: 'fuera', vinculado: false, correo: null, codigo: null, error: null, aviso: null, invitacion: null, invitador: false });
});

// Al terminar, nada en marcha.
afterEach(() => detenerSync());

// Alta y entrada.
describe('crear cuenta y entrar', () => {
  // Alta.
  it('crea las llaves, enseña el código y nunca manda la contraseña', async () => {
    expect(await sesion().crearCuenta(CORREO, CONTRASENA, INVITACION)).toBeNull();
    expect(sesion().estado).toBe('codigo-nuevo');
    expect(sesion().codigo).toMatch(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
    expect(mockNube.llaves.size).toBe(1);
    expect(mockNube.enviado).not.toContain(CONTRASENA);
    // Sin confirmar el código, al volver a abrir se vuelve a enseñar.
    await sesion().iniciar();
    expect(sesion().estado).toBe('codigo-nuevo');
    await sesion().confirmarCodigoGuardado();
    expect(sesion().estado).toBe('dentro');
  });

  // Contraseña floja.
  it('rechaza una contraseña fácil', async () => {
    expect(await sesion().crearCuenta(CORREO, '1234567890', INVITACION)).toBeTruthy();
    expect(mockNube.usuarios.size).toBe(0);
  });

  // Entrar.
  it('entra con la contraseña buena y no con otra', async () => {
    await estrenar();
    await sesion().volverAEntrar();
    expect(await sesion().entrar(CORREO, 'otra-contrasena-mala')).toMatch(/no son correctos/);
    expect(sesion().estado).toBe('fuera');
    expect(await sesion().entrar(CORREO, CONTRASENA)).toBeNull();
    expect(sesion().estado).toBe('dentro');
  });

  // Recuperación.
  it('con el código de recuperación pone una contraseña nueva; con otro código, no', async () => {
    const codigo = await estrenar();
    await sesion().volverAEntrar();
    // El enlace del correo abre una sesión.
    mockNube.sesion = { user: mockNube.usuarios.get(CORREO)! };
    const antes = mockNube.usuarios.get(CORREO)!.password;
    expect(await sesion().recuperar('0000-0000-0000-0000-0000-0000-0000-0000', 'nueva-frase-muy-larga')).toMatch(/no es correcto/);
    expect(mockNube.usuarios.get(CORREO)!.password).toBe(antes);
    expect(await sesion().recuperar(codigo, 'nueva-frase-muy-larga')).toBeNull();
    expect(sesion().estado).toBe('dentro');
    await sesion().volverAEntrar();
    expect(await sesion().entrar(CORREO, 'nueva-frase-muy-larga')).toBeNull();
    expect(sesion().estado).toBe('dentro');
  });
});

// Primera sincronización y otra cuenta.
describe('datos del dispositivo', () => {
  // Con datos previos se pregunta.
  it('antes de unir guarda una copia y no duplica', async () => {
    useAlmacen.setState({ cuentas: [CUENTA] });
    await estrenar();
    expect(sesion().estado).toBe('primera-vez');
    expect(sesion().resumen?.porTipo.cuenta.nuevosAqui).toBe(1);
    expect(await leerSecreto(CLAVES.copiaPrevia)).toContain('Nómina');
    await sesion().elegirPrimeraVez('unir');
    expect(sesion().estado).toBe('dentro');
    await sesion().conectar();
    await sincronizarAhora();
    expect(useAlmacen.getState().cuentas).toEqual([CUENTA]);
    expect((await sesion().salir({ perderPendientes: false })).hecho).toBe(true);
  });

  // Otra cuenta no se mezcla.
  it('si entra otra cuenta lo explica y no mezcla los datos', async () => {
    await estrenar();
    useAlmacen.setState({ cuentas: [CUENTA] });
    await sesion().volverAEntrar();
    expect(await sesion().crearCuenta('luis@ejemplo.test', CONTRASENA, OTRA_INVITACION)).toBeNull();
    expect(sesion().estado).toBe('otra-cuenta');
    expect(useAlmacen.getState().cuentas).toHaveLength(1);
    await sesion().borrarDatosYContinuar();
    expect(useAlmacen.getState().cuentas).toHaveLength(0);
    expect(sesion().estado).toBe('codigo-nuevo');
  });
});

// El alta exige invitación.
describe('invitación', () => {
  // Con una buena, escrita de cualquier manera.
  it('acepta el código escrito a mano o el enlace entero', async () => {
    expect(await sesion().crearCuenta(CORREO, CONTRASENA, ' https://ejemplo.test/app/#invitacion=abcde-fghjk-mnpqr-stvwx ')).toBeNull();
    expect(sesion().estado).toBe('codigo-nuevo');
    expect(mockNube.validas.has(INVITACION)).toBe(false);
  });

  // Sin ella o ya usada.
  it('sin invitación, inventada o ya usada no hay cuenta, y lo dice claro', async () => {
    for (const mala of ['', 'loquesea', '99999-99999-99999-99999']) {
      expect(await sesion().crearCuenta(CORREO, CONTRASENA, mala)).toBe('La invitación no vale: ya se ha usado, ha caducado o está mal escrita. Pide otra.');
    }
    expect(mockNube.usuarios.size).toBe(0);
    expect(sesion().estado).toBe('fuera');
  });

  // Un fallo que no es de la invitación no la gasta ni la olvida.
  it('con un correo que ya existe o una contraseña floja no se gasta', async () => {
    await estrenar();
    await sesion().volverAEntrar();
    useSesion.setState({ invitacion: OTRA_INVITACION });
    expect(await sesion().crearCuenta(CORREO, CONTRASENA, OTRA_INVITACION)).toBe('Ya hay una cuenta con ese correo.');
    expect(await sesion().crearCuenta('eva@ejemplo.test', '1234567890', OTRA_INVITACION)).toBeTruthy();
    expect(mockNube.validas.has(OTRA_INVITACION)).toBe(true);
    expect(sesion().invitacion).toBe(OTRA_INVITACION);
  });

  // La rechazada se olvida para poder escribir otra.
  it('olvida la del enlace cuando no vale', async () => {
    useSesion.setState({ invitacion: '99999-99999-99999-99999' });
    await sesion().crearCuenta(CORREO, CONTRASENA, '99999-99999-99999-99999');
    expect(sesion().invitacion).toBeNull();
  });

  // Con sesión no tiene sentido.
  it('con la sesión ya iniciada se ignora', async () => {
    await estrenar();
    useSesion.setState({ invitacion: OTRA_INVITACION });
    await sesion().iniciar();
    expect(sesion().estado).toBe('dentro');
    expect(sesion().invitacion).toBeNull();
  });
});

// Salir y sesión revocada.
describe('cerrar sesión', () => {
  // Con pendientes no se pierde nada sin avisar.
  it('avisa si quedan cambios sin subir y no borra nada hasta que se decide', async () => {
    await estrenar();
    await sesion().conectar();
    await sincronizarAhora();
    // Se va internet y se apunta una cuenta.
    mockNube.caido = true;
    useAlmacen.getState().guardarCuenta(CUENTA);
    await sincronizarAhora();
    const resultado = await sesion().salir({ perderPendientes: false });
    expect(resultado).toEqual({ hecho: false, pendientes: 1 });
    expect(useAlmacen.getState().cuentas).toHaveLength(1);
    expect(sesion().estado).toBe('dentro');
    // Vuelve internet: se sube y entonces sí se cierra.
    mockNube.caido = false;
    await sincronizarAhora();
    expect(await sesion().salir({ perderPendientes: false })).toEqual({ hecho: true, pendientes: 0 });
    expect(useAlmacen.getState().cuentas).toHaveLength(0);
    expect(await leerSecreto(CLAVES.estadoSync)).toBeNull();
    expect(await leerSecreto(CLAVES.llaveSync)).toBeNull();
    // Al volver a entrar, la cuenta sigue en la nube (vaciar el dispositivo no la borró).
    expect(await sesion().entrar(CORREO, CONTRASENA)).toBeNull();
    await sesion().conectar();
    await sincronizarAhora();
    expect(useAlmacen.getState().cuentas).toEqual([CUENTA]);
  });

  // Salir perdiendo los cambios, a sabiendas.
  it('permite salir perdiendo los cambios si se pide', async () => {
    await estrenar();
    mockNube.caido = true;
    useAlmacen.getState().guardarCuenta(CUENTA);
    expect((await sesion().salir({ perderPendientes: true })).hecho).toBe(true);
    expect(sesion().estado).toBe('fuera');
    expect(useAlmacen.getState().cuentas).toHaveLength(0);
  });

  // El servidor cierra la sesión.
  it('si el servidor cierra la sesión sale sin borrar nada y al volver sigue donde estaba', async () => {
    await estrenar();
    await sesion().iniciar();
    useAlmacen.getState().guardarCuenta(CUENTA);
    mockNube.sesion = null;
    mockNube.aviso?.('SIGNED_OUT');
    // El aviso se atiende en la siguiente vuelta.
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(sesion().estado).toBe('fuera');
    expect(useAlmacen.getState().cuentas).toHaveLength(1);
    expect(await leerSecreto(CLAVES.llaveSync)).toBeNull();
    expect(await sesion().entrar(CORREO, CONTRASENA)).toBeNull();
    expect(sesion().estado).toBe('dentro');
    expect(useAlmacen.getState().cuentas).toHaveLength(1);
  });
});

// Las fotos de los tickets al cerrar sesión.
describe('cerrar sesión con fotos', () => {
  // Una foto sin subir es un cambio pendiente.
  it('avisa de la foto sin subir y, ya subida, sale y la borra de este dispositivo', async () => {
    await estrenar();
    await sesion().conectar();
    await sincronizarAhora();
    // Sin internet se apunta un gasto con foto.
    mockNube.caido = true;
    await guardarTickets([{ id: 'foto-1', bytes: jpegDePrueba() }]);
    useAlmacen.setState({ movimientos: [{ id: 'm1', tipo: 'gasto', importe: 3, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: null, nota: '', recurrenteId: null, tickets: ['foto-1'] }] });
    const antes = await sesion().salir({ perderPendientes: false });
    // El movimiento y la foto.
    expect(antes).toEqual({ hecho: false, pendientes: 2 });
    // Vuelve internet: se sube todo.
    mockNube.caido = false;
    await sincronizarAhora();
    expect(mockNube.fotos.size).toBe(1);
    expect(useSync.getState().visible).toMatchObject({ fase: 'sincronizado', pendientes: 0 });
    await expect(sesion().salir({ perderPendientes: false })).resolves.toEqual({ hecho: true, pendientes: 0 });
    // Fuera de este dispositivo, pero sigue en la nube.
    await expect(idsTicketsGuardados()).resolves.toEqual([]);
    expect(mockNube.fotos.size).toBe(1);
    await expect(leerSecreto(CLAVES.fotosSync)).resolves.toBeNull();
  });
});

// El guardián de «Cerrar sesión» con los datos subidos y una foto que no.
describe('cerrar sesión con solo una foto por subir', () => {
  // La cabecera y el guardián dicen lo mismo, y no se sale sin avisar.
  it('no sale ni borra nada, y cuenta lo mismo que la cabecera', async () => {
    await estrenar();
    await sesion().conectar();
    await sincronizarAhora();
    // El movimiento sube, la foto no.
    mockNube.fotosCaidas = true;
    await guardarTickets([{ id: 'foto-1', bytes: jpegDePrueba() }]);
    useAlmacen.setState({ movimientos: [{ id: 'm1', tipo: 'gasto', importe: 3, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: null, nota: '', recurrenteId: null, tickets: ['foto-1'] }] });
    await sincronizarAhora();
    expect(useSync.getState().visible).toMatchObject({ fase: 'pendiente', pendientes: 1 });
    await expect(contarPendientes()).resolves.toBe(1);
    await expect(sesion().salir({ perderPendientes: false })).resolves.toEqual({ hecho: false, pendientes: 1 });
    expect(sesion().estado).toBe('dentro');
    expect(useAlmacen.getState().movimientos).toHaveLength(1);
    await expect(idsTicketsGuardados()).resolves.toEqual(['foto-1']);
  });
});

// Actualizar desde la 2.0, que bajaba las inversiones sin entenderlas.
describe('estado guardado por la 2.0', () => {
  // La base la tiene viva y aquí no está: no es un borrado.
  it('al actualizar, la inversión bajada por la 2.0 aparece y no se borra de la nube', async () => {
    // Cuenta de inversión con una inversión, ya subida.
    await estrenar();
    useAlmacen.getState().guardarCuenta({ ...CUENTA, tipo: 'inversion' });
    useAlmacen.getState().guardarPosicion({ id: 'p1', cuentaId: 'c1', nombre: 'Fondo inventado', tipo: 'fondo', participaciones: null, valorReferencia: 100, fechaReferencia: '2026-12-01' });
    await sesion().conectar();
    await sincronizarAhora();
    detenerSync();
    expect(JSON.parse((await leerSecreto(CLAVES.estadoSync)) as string).tipos).toContain('posicion');
    // Como lo deja la 2.0: la base la conoce, los datos no la tienen y el estado no apunta qué tipos entendía.
    const estado = JSON.parse((await leerSecreto(CLAVES.estadoSync)) as string);
    delete estado.tipos;
    await recordarSecreto(CLAVES.estadoSync, JSON.stringify(estado));
    useAlmacen.setState({ posiciones: [] });
    // Último cambio de la nube.
    const enLaNube = () => (mockNube.servidores.values().next().value as { ultimo(): Promise<number> }).ultimo();
    const antes = await enLaNube();
    // «Cerrar sesión» no cuenta nada pendiente.
    await expect(contarPendientes()).resolves.toBe(0);
    // Se sincroniza con la versión nueva.
    await sesion().conectar();
    await sincronizarAhora();
    expect(useAlmacen.getState().posiciones.map((p) => p.id)).toEqual(['p1']);
    // Nada subido: ni lápida ni nada.
    await expect(enLaNube()).resolves.toBe(antes);
  });
});

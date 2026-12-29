// =============================================================================
// PRUEBAS · REGLAS DE LA SINCRONIZACIÓN
// -----------------------------------------------------------------------------
// Una prueba por cada regla del contrato (docs/sincronizacion.md): registros,
// fusión, motor, planificador, cifrado, llaves y la primera vez.
// =============================================================================

// Aplica una transferencia como lo hace la app.
import { aplicarTransferenciaACuentas } from '@/features/transferencias/calculos';
// Reparto inicial.
import { seccionesBasicas } from '@/features/reparto/tipos';
// Cifrado de los registros.
import { crearCifrador } from './cifradoSync';
// Fusión.
import { fusionar } from './fusion';
// Llaves.
import * as llaves from './llaves';
// Motor.
import { crearMotor } from './motor';
// Planificador.
import { crearPlanificador } from './planificador';
// Primera vez.
import { compararConNube } from './primeraVez';
// Registros.
import { aDatos, aRegistros, calcularPendientes, canonico, iguales, normalizar, ponerAlDia, TIPOS_CONOCIDOS } from './registros';
// Servidor en memoria.
import { cifradorClaro, ServidorEnMemoria } from './servidorEnMemoria';
// Tipos.
import { ErrorSinConexion, ErrorSync, type Datos, type DatosSincronizables, type EstadoMotor, type EstadoVisible, type FaseSync, type RegistroBase, type TipoRegistro } from './tipos';

// PBKDF2 tarda: más margen.
jest.setTimeout(60_000);

// Datos vacíos.
const vacios = (): DatosSincronizables => ({ cuentas: [], movimientos: [], recurrentes: [], objetivos: [], posiciones: [], transferencias: [], categoriasPropias: [], presupuestos: [], suscripcionesIgnoradas: [], reparto: seccionesBasicas(70, 20, 10), baseReparto: 'ingresos', moneda: 'EUR', conflictos: [] });
// Cuenta de prueba.
const cuenta = (id: string, saldo: number, extra: object = {}) => ({ id, nombre: 'Nómina', banco: 'BBVA', tipo: 'corriente' as const, saldo, color: '#000', ...extra });
// Movimiento de prueba.
const gasto = (id: string, importe: number, extra: object = {}) => ({ id, tipo: 'gasto' as const, importe, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: 'c' as string | null, nota: 'café', recurrenteId: null as string | null, ...extra });
// Objetivo de prueba.
const objetivo = (id: string, extra: object = {}) => ({ id, nombre: 'Viaje', icono: 'star' as const, color: '#000', meta: 100, fecha: null, cuentaId: null, ahorrado: 0, hito: 0, creado: '2026-01-01', ...extra });
// Fusión abreviada.
const unir = (tipo: TipoRegistro, base: Datos | null | undefined, local: Datos | null, remoto: Datos | null) => fusionar({ tipo, base, local, remoto });
// Base a partir de unos datos (como si ya estuvieran subidos).
const baseDe = (d: DatosSincronizables): Record<string, RegistroBase> => Object.fromEntries([...aRegistros(d, {}, new Date(0))].map(([k, r]) => [k, { ...r, dispositivo: 'x', version: 1 }]));

// Conversiones entre datos y registros.
describe('registros', () => {
  // Comparar contenidos.
  test('canónico: claves ordenadas, sin undefined, distingue borrado de inexistente', () => {
    // El orden de las claves no importa.
    expect(canonico({ b: 1, a: [{ d: undefined, c: 2 }] })).toBe('{"a":[{"c":2}],"b":1}');
    // Borrado no es lo mismo que inexistente.
    expect(iguales(null, undefined)).toBe(false);
  });

  // Ida y vuelta de una cuenta.
  test('la cuenta viaja sin saldo, el saldo se reconstruye y se conservan campos desconocidos', () => {
    // Cuenta con un campo desconocido y tres movimientos (uno de extracto).
    const d = { ...vacios(), cuentas: [cuenta('c', 90.3, { nuevoCampo: 7 })], movimientos: [gasto('m1', 0.1), gasto('m2', 0.2), gasto('m3', 50, { origen: 'extracto' })] };
    // A registros.
    const r = aRegistros(d, {});
    // Saldo inicial sin contar el extracto.
    expect(r.get('cuenta:c')!.datos).toMatchObject({ saldoInicial: 90.6, nuevoCampo: 7 });
    // El saldo no viaja.
    expect(r.get('cuenta:c')!.datos).not.toHaveProperty('saldo');
    // Al volver queda igual.
    expect(canonico(aDatos(r, d))).toBe(canonico(d));
  });

  // Qué falta por subir.
  test('pendientes: nuevos, cambiados y borrados; los ajustes de fábrica no se suben', () => {
    // Dos movimientos.
    const d = { ...vacios(), movimientos: [gasto('m1', 1), gasto('m2', 2)] };
    // Una app recién instalada no tiene nada que subir.
    expect(calcularPendientes(aRegistros(vacios(), {}), {})).toEqual([]);
    // Como si ya estuvieran en el servidor.
    const base = baseDe(d);
    // Uno cambia, otro aparece y otro desaparece.
    const p = calcularPendientes(aRegistros({ ...d, movimientos: [gasto('m1', 9), gasto('m3', 3)] }, base), base);
    // Cambio, alta y lápida con sus versiones.
    expect(p.map((x) => [x.clave, x.version, x.datos === null])).toEqual([['movimiento:m1', 2, false], ['movimiento:m3', 1, false], ['movimiento:m2', 2, true]]);
    // Lo nuevo va detrás de lo conocido.
    expect(p[1].orden).toBeGreaterThan(base['movimiento:m2'].orden);
  });

  // Referencias a cosas que no existen.
  test('normalizar arregla las referencias rotas', () => {
    // Movimiento, objetivo y presupuesto huérfanos.
    const d = normalizar({ ...vacios(), movimientos: [gasto('m', 1, { categoriaId: 'propia-x', recurrenteId: 'r' })], objetivos: [objetivo('o', { cuentaId: 'z' })], presupuestos: [{ categoriaId: 'propia-x', limite: 1 }] });
    // Sin cuenta ni fijo y en "Otros".
    expect(d.movimientos[0]).toMatchObject({ cuentaId: null, recurrenteId: null, categoriaId: 'otros-gastos' });
    // El objetivo se queda sin cuenta.
    expect(d.objetivos[0].cuentaId).toBeNull();
    // El presupuesto desaparece.
    expect(d.presupuestos).toEqual([]);
  });
});

// Reglas de fusión.
describe('fusión', () => {
  // Base común.
  const base = { a: 1, b: 1 };

  // Un lado.
  test('solo cambia un lado', () => {
    // Edición local.
    expect(unir('movimiento', base, { a: 2, b: 1 }, base)).toEqual({ datos: { a: 2, b: 1 }, choque: null });
    // Borrado remoto.
    expect(unir('movimiento', base, base, null)).toEqual({ datos: null, choque: null });
    // Borrado local.
    expect(unir('movimiento', base, null, base)).toEqual({ datos: null, choque: null });
  });

  // Dos lados.
  test('campo a campo, y el mismo campo es conflicto con ganador remoto', () => {
    // Campos distintos: se juntan.
    expect(unir('movimiento', base, { a: 2, b: 1 }, { a: 1, b: 3 })).toEqual({ datos: { a: 2, b: 3 }, choque: null });
    // Mismo campo: gana el servidor.
    expect(unir('movimiento', base, { a: 2, b: 2 }, { a: 3, b: 1 })).toEqual({ datos: { a: 3, b: 2 }, choque: { clase: 'edicion', campos: ['a'] } });
  });

  // Borrado y edición.
  test('borrado contra edición: gana el borrado con conflicto', () => {
    // Borra aquí, edita allí.
    expect(unir('movimiento', base, null, { a: 2, b: 1 }).choque?.clase).toBe('borrado');
    // Edita aquí, borra allí.
    expect(unir('movimiento', base, { a: 2, b: 1 }, null)).toEqual({ datos: null, choque: { clase: 'borrado', campos: [] } });
  });

  // Creado en los dos.
  test('sin base', () => {
    // Lo igual y lo exclusivo no chocan.
    expect(unir('movimiento', undefined, { a: 1, x: 1 }, { a: 1, y: 2 })).toEqual({ datos: { a: 1, x: 1, y: 2 }, choque: null });
    // Lo distinto sí.
    expect(unir('movimiento', undefined, { a: 1 }, { a: 2 }).choque?.campos).toEqual(['a']);
  });

  // Reglas sin preguntar.
  test('excepciones automáticas', () => {
    // Intereses y extracto de una cuenta.
    const c = unir('cuenta', { interesesHasta: '2026-01-01', restoIntereses: 0, extractoHasta: 'a' }, { interesesHasta: '2026-01-09', restoIntereses: 1, extractoHasta: 'c' }, { interesesHasta: '2026-01-05', restoIntereses: 2, extractoHasta: 'b' });
    // Gana lo más avanzado.
    expect(c).toEqual({ datos: { interesesHasta: '2026-01-09', restoIntereses: 1, extractoHasta: 'c' }, choque: null });
    // Movimiento de intereses.
    const m = { automatico: 'intereses', importe: 1, fecha: '2026-01-01' };
    // Gana la fecha mayor.
    expect(unir('movimiento', m, { ...m, importe: 3, fecha: '2026-01-03' }, { ...m, importe: 2, fecha: '2026-01-02' }).datos).toMatchObject({ importe: 3, fecha: '2026-01-03' });
    // A igualdad de fecha, el servidor.
    expect(unir('movimiento', m, { ...m, importe: 3 }, { ...m, importe: 2 })).toEqual({ datos: { ...m, importe: 2 }, choque: null });
    // Hito mayor y aportaciones sumadas.
    expect(unir('objetivo', { hito: 0, ahorrado: 10 }, { hito: 50, ahorrado: 15 }, { hito: 25, ahorrado: 15 }).datos).toEqual({ hito: 50, ahorrado: 20 });
    // Nunca baja de cero.
    expect(unir('objetivo', { ahorrado: 10 }, { ahorrado: 0 }, { ahorrado: 2 }).datos).toEqual({ ahorrado: 0 });
    // Fotos: se quita lo quitado y se suma lo añadido.
    expect(unir('movimiento', { tickets: ['a', 'b'] }, { tickets: ['a', 'b', 'c'] }, { tickets: ['b', 'd'] })).toEqual({ datos: { tickets: ['b', 'd', 'c'] }, choque: null });
  });

  // Ajustes de fábrica.
  test('un ajuste de fábrica no compite', () => {
    // Aquí de fábrica.
    expect(unir('ajuste', undefined, { valor: 'EUR' }, { valor: 'USD' })).toEqual({ datos: { valor: 'USD' }, choque: null });
    // Allí de fábrica.
    expect(unir('ajuste', undefined, { valor: 'GBP' }, { valor: 'EUR' })).toEqual({ datos: { valor: 'GBP' }, choque: null });
  });
});

// Dispositivo mínimo en memoria con su motor.
function aparato(servidor: ServidorEnMemoria, nombre: string, usuarioId = 'u', pagina?: number) { // Un dispositivo de prueba.
  // Lo que se observa del aparato.
  const a = { datos: vacios(), estado: null as EstadoMotor | null, escrituras: 0, sinRed: false, visto: [] as EstadoVisible[] };
  // Contador de ids.
  let n = 0;
  // Fallo de red simulado.
  const probar = () => {
    // Sin conexión.
    if (a.sinRed) throw new ErrorSinConexion();
  };
  // Motor.
  const motor = crearMotor({
    // Usuario.
    usuarioId,
    // Filas por página (la de la app si no se dice).
    pagina, // Tamaño de página.
    // Cifrador sin cifrar.
    cifrador: cifradorClaro(),
    // Servidor con red que puede fallar.
    servidor: { bajar: async (c, l) => (probar(), servidor.bajar(c, l)), ultimo: async () => (probar(), servidor.ultimo()), subir: async (c) => (probar(), servidor.subir(c)) },
    // Dispositivo.
    dispositivo: {
      // Nombre.
      nombre,
      // Copia de los datos.
      leerDatos: () => structuredClone(a.datos),
      // Escritura.
      escribirDatos: (d) => {
        // Se cuenta.
        a.escrituras++;
        // Se guarda.
        a.datos = d;
      },
      // Nada que esperar.
      guardarDatosYa: async () => {},
      // Estado guardado.
      leerEstado: async () => a.estado && ponerAlDia(a.estado), // Como el controlador real.
      // Guardar estado.
      guardarEstado: async (e) => {
        // Se cuenta.
        a.escrituras++;
        // Se guarda.
        a.estado = structuredClone(e);
      },
      // Hora fija.
      ahora: () => new Date('2026-12-22T10:00:00Z'),
      // Ids.
      crearId: () => `${nombre}-${n++}`,
    },
    // Estados publicados.
    alCambiar: (e) => a.visto.push(e),
  });
  // Aparato con su motor.
  return Object.assign(a, { motor });
}

// Ciclo del motor.
describe('motor', () => {
  // Dos dispositivos con diez movimientos sincronizados.
  async function pareja() {
    // Servidor común.
    const s = new ServidorEnMemoria();
    // Primer aparato.
    const uno = aparato(s, 'uno');
    // Segundo.
    const dos = aparato(s, 'dos');
    // Una cuenta y doce movimientos.
    uno.datos = { ...vacios(), cuentas: [cuenta('c', 100)], movimientos: Array.from({ length: 12 }, (_, i) => gasto(`m${i}`, 1)) };
    // Sube.
    await uno.motor.sincronizar();
    // Baja.
    await dos.motor.sincronizar();
    // Los tres.
    return { s, uno, dos };
  }

  // Estado y fases.
  test('sincroniza y publica el estado', async () => {
    // Dos aparatos al día.
    const { uno, dos } = await pareja();
    // Mismos datos.
    expect(canonico(dos.datos)).toBe(canonico(uno.datos));
    // Al día.
    expect(uno.motor.estado()).toMatchObject({ fase: 'sincronizado', pendientes: 0 });
    // Un cambio.
    uno.datos.movimientos.push(gasto('n', 1, { cuentaId: null }));
    // Recuento.
    uno.motor.revisarPendientes();
    // Pendiente.
    expect(uno.motor.estado()).toMatchObject({ fase: 'pendiente', pendientes: 1 });
    // Sin red.
    uno.sinRed = true;
    // Ciclo.
    await uno.motor.sincronizar();
    // Queda dicho.
    expect(uno.motor.estado()).toMatchObject({ fase: 'sin-conexion', pendientes: 1 });
  });

  // Tope de espacio del usuario.
  test('sin espacio: queda el error, no se pierde nada y entra cuando hay sitio', async () => { // Tope de espacio.
    // Dos aparatos al día.
    const { s, uno } = await pareja(); // Dos aparatos al día.
    // El servidor rechaza la subida.
    const subida = jest.spyOn(s, 'subir').mockRejectedValue(new ErrorSync('sin-espacio')); // El servidor rechaza.
    // Un cambio.
    uno.datos.movimientos.push(gasto('n', 1, { cuentaId: null })); // Un cambio.
    // Ciclo.
    await uno.motor.sincronizar(); // Ciclo.
    // Un solo intento, y queda dicho.
    expect(subida).toHaveBeenCalledTimes(1); // Un solo intento.
    expect(uno.motor.estado()).toMatchObject({ fase: 'error', motivo: 'sin-espacio', pendientes: 1 }); // Queda dicho.
    expect(uno.datos.movimientos.some((m) => m.id === 'n')).toBe(true); // El cambio sigue aquí.
    // Vuelve a haber sitio.
    subida.mockRestore(); // Vuelve a haber sitio.
    await uno.motor.sincronizar(); // Ciclo.
    expect(uno.motor.estado()).toMatchObject({ fase: 'sincronizado', pendientes: 0 }); // Todo subido.
  });

  // Servidor que repite la misma página.
  test('una página llena que no avanza corta la bajada con un error', async () => { // Servidor que no avanza.
    // Un aparato con datos ya subidos.
    const { s } = await pareja(); // Datos ya subidos.
    // Otro que baja de dos en dos de un servidor que siempre da las mismas filas.
    const filas = await s.bajar(0, 2); // Siempre las mismas filas.
    const bajar = jest.spyOn(s, 'bajar').mockResolvedValue(filas); // Servidor atascado.
    const dos = aparato(s, 'tres', 'u', 2); // Baja de dos en dos.
    await dos.motor.sincronizar(); // Tiene que terminar.
    // Para a la segunda.
    expect(bajar).toHaveBeenCalledTimes(2); // Para a la segunda.
    expect(dos.motor.estado()).toMatchObject({ fase: 'error', motivo: 'servidor' }); // Con error.
  });

  // Freno confirmado.
  test('freno de borrado masivo: confirmar', async () => {
    // Dos aparatos al día.
    const { uno, dos } = await pareja();
    // Se borra todo.
    uno.datos.movimientos = [];
    // Ciclo.
    await uno.motor.sincronizar();
    // Pregunta antes.
    expect(uno.motor.estado()).toMatchObject({ fase: 'confirmar-borrado', borrados: 12 });
    // Acepta.
    uno.motor.confirmarBorrado();
    // Termina.
    await uno.motor.sincronizar();
    // Llega al otro.
    await dos.motor.sincronizar();
    // Borrado en los dos.
    expect(dos.datos.movimientos).toEqual([]);
  });

  // Freno deshecho.
  test('freno de borrado masivo: recuperar de la nube (con sus efectos en cadena)', async () => {
    // Un aparato al día.
    const { uno } = await pareja();
    // Foto.
    const antes = canonico(uno.datos);
    // Borrar todo.
    uno.datos = { ...vacios() };
    // Ciclo.
    await uno.motor.sincronizar();
    // Pregunta.
    expect(uno.motor.estado().fase).toBe('confirmar-borrado');
    // Recupera.
    await uno.motor.recuperarDeLaNube();
    // Todo como antes.
    expect(canonico(uno.datos)).toBe(antes);
    // Al día.
    expect(uno.motor.estado().fase).toBe('sincronizado');
  });

  // Conflicto compartido.
  test('conflicto: se ve en los dos y al resolver desaparece de los dos', async () => {
    // Dos aparatos al día.
    const { uno, dos } = await pareja();
    // Uno cambia la nota.
    uno.datos.movimientos[0].nota = 'de uno';
    // El otro también.
    dos.datos.movimientos[0].nota = 'de dos';
    // Sube el primero.
    await uno.motor.sincronizar();
    // El segundo detecta.
    await dos.motor.sincronizar();
    // El primero lo recibe.
    await uno.motor.sincronizar();
    // Un aviso.
    expect(uno.datos.conflictos).toHaveLength(1);
    // Manda lo que llegó antes.
    expect(uno.datos.movimientos[0].nota).toBe('de uno');
    // Se elige la otra.
    uno.motor.resolverConflicto(uno.datos.conflictos[0].id, 'descartada');
    // Sube.
    await uno.motor.sincronizar();
    // Baja.
    await dos.motor.sincronizar();
    // La elegida en los dos y sin avisos.
    expect([uno.datos.movimientos[0].nota, dos.datos.movimientos[0].nota, uno.datos.conflictos.length, dos.datos.conflictos.length]).toEqual(['de dos', 'de dos', 0, 0]);
  });

  // Recuperar.
  test('recuperar un borrado: la versión sigue a la de la lápida', async () => {
    // Dos aparatos al día.
    const { s, uno, dos } = await pareja();
    // Uno borra.
    uno.datos.movimientos = uno.datos.movimientos.slice(1);
    // Y ajusta el saldo como la app.
    uno.datos.cuentas[0].saldo = 101;
    // El otro edita.
    dos.datos.movimientos[0].nota = 'editado';
    // Sube el borrado.
    await uno.motor.sincronizar();
    // Conflicto.
    await dos.motor.sincronizar();
    // Es de borrado.
    expect(dos.datos.conflictos[0].clase).toBe('borrado');
    // Se recupera.
    dos.motor.resolverConflicto(dos.datos.conflictos[0].id, 'descartada');
    // Sube.
    await dos.motor.sincronizar();
    // Baja.
    await uno.motor.sincronizar();
    // Vuelve editado.
    expect(uno.datos.movimientos[0]).toMatchObject({ id: 'm0', nota: 'editado' });
    // Alta, lápida y recuperación.
    expect(s.filas.get('movimiento:m0')!.version).toBe(3);
  });

  // Servidor vaciado.
  test('nube reiniciada: no se sube nada', async () => {
    // Un aparato al día.
    const { s, uno } = await pareja();
    // Sin filas.
    s.filas.clear();
    // Contador a cero.
    s.seq = 0;
    // Un cambio.
    uno.datos.movimientos.push(gasto('n', 1));
    // Ciclo.
    await uno.motor.sincronizar();
    // Error claro.
    expect(uno.motor.estado()).toMatchObject({ fase: 'error', motivo: 'nube-reiniciada' });
    // Sigue vacío.
    expect(s.filas.size).toBe(0);
  });

  // Otro usuario.
  test('datos de otro usuario: no se toca nada', async () => {
    // Un aparato al día.
    const { s, uno } = await pareja();
    // Aparato de otra sesión.
    const otro = aparato(s, 'otro', 'v');
    // Con el estado del primero.
    otro.estado = uno.estado;
    // Ciclo.
    await otro.motor.sincronizar();
    // Error de sesión.
    expect(otro.motor.estado()).toMatchObject({ fase: 'error', motivo: 'sesion' });
    // Sin escrituras.
    expect(otro.escrituras).toBe(0);
  });

  // Detener.
  test('tras detener no escribe nada, aunque haya un ciclo en vuelo', async () => {
    // Dos aparatos al día.
    const { uno, dos } = await pareja();
    // Un cambio.
    uno.datos.movimientos.push(gasto('n', 1));
    // Sube.
    await uno.motor.sincronizar();
    // Cuántas escrituras había.
    const escrituras = dos.escrituras;
    // Ciclo en vuelo.
    const ciclo = dos.motor.sincronizar();
    // Se detiene.
    dos.motor.detener();
    // Termina.
    await ciclo;
    // Ninguna más.
    expect(dos.escrituras).toBe(escrituras);
  });

  // Encadenado.
  test('nunca dos ciclos a la vez: el segundo se encadena', async () => {
    // Un aparato al día.
    const { uno } = await pareja();
    // Primer ciclo.
    const primero = uno.motor.sincronizar();
    // Cambio mientras tanto.
    uno.datos.movimientos.push(gasto('n', 1));
    // La misma promesa.
    expect(uno.motor.sincronizar()).toBe(primero);
    // Espera.
    await primero;
    // Al día.
    expect(uno.motor.estado().fase).toBe('sincronizado');
  });
});

// Cuándo se sincroniza.
describe('planificador', () => {
  // Con temporizadores falsos.
  test('espera tras un cambio, sondeo y espera creciente de 2 a 60 s', async () => {
    // Tareas programadas.
    let tareas: { id: number; fn: () => void; ms: number }[] = [];
    // Contador.
    let n = 0;
    // Fase simulada.
    let fase: FaseSync = 'sincronizado';
    // Ciclo simulado.
    const sincronizar = jest.fn(async () => {});
    // Planificador.
    const p = crearPlanificador({
      // Motor falso.
      motor: { sincronizar, revisarPendientes: () => {}, estado: () => ({ fase, pendientes: 0, borrados: 0, motivo: null, ultimaSync: null }) },
      // Temporizador falso.
      temporizador: { poner: (fn, ms) => (tareas.push({ id: ++n, fn, ms }), n), quitar: (id) => (tareas = tareas.filter((t) => t.id !== id)) },
    });
    // Deja correr las promesas.
    const vaciar = () => new Promise<void>((r) => setImmediate(() => r()));
    // Ejecuta la primera tarea.
    const correr = async () => {
      // La saca.
      const t = tareas.shift()!;
      // La corre.
      t.fn();
      // Espera.
      await vaciar();
    };
    // Se abre la app.
    p.avisarVisible(true);
    // Espera.
    await vaciar();
    // Queda el sondeo.
    expect(tareas.map((t) => t.ms)).toEqual([20000]);
    // Dos cambios seguidos.
    p.avisarCambioLocal();
    // El segundo reinicia la espera.
    p.avisarCambioLocal();
    // Una sola espera de 800 ms.
    expect(tareas.map((t) => t.ms)).toEqual([20000, 800]);
    // Quitamos el sondeo de la cola.
    tareas.shift();
    // Se cumple la espera.
    await correr();
    // Un ciclo más.
    expect(sincronizar).toHaveBeenCalledTimes(2);
    // Empieza a fallar.
    fase = 'error';
    // Esperas observadas.
    const esperas: number[] = [];
    // Siete fallos.
    for (let i = 0; i < 7; i++) {
      // Cada reintento.
      await correr();
      // Apuntado.
      esperas.push(tareas[0].ms);
    }
    // De 2 a 60 segundos.
    expect(esperas).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000]);
    // Vuelve a ir bien.
    fase = 'sincronizado';
    // Vuelve la red.
    p.avisarConexion();
    // Espera.
    await vaciar();
    // Sondeo normal.
    expect(tareas.map((t) => t.ms)).toEqual([20000]);
    // Se oculta.
    p.avisarVisible(false);
    // Sin sondeo.
    expect(tareas).toEqual([]);
    // Aviso remoto.
    p.avisarCambioRemoto();
    // Espera.
    await vaciar();
    // Se detiene.
    p.detener();
    // Nada programado.
    expect(tareas).toEqual([]);
  });
});

// Cifrado.
describe('cifrado y llaves', () => {
  // Registro de ejemplo.
  const registro = { tipo: 'movimiento' as const, id: 'm', orden: 1, dispositivo: 'iPhone', datos: { nota: 'secreto' } };

  // Cifrar y descifrar.
  test('ida y vuelta, id opaco y detección de manipulaciones', async () => {
    // Llave.
    const llave = await llaves.crearLlaveDatos();
    // Cifrador.
    const c = await crearCifrador(llave, 'u');
    // Id opaco.
    const id = await c.idOpaco('movimiento:m');
    // 32 cifras.
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    // Fila.
    const fila = { id, version: 2, seq: 1, cifrado: await c.cifrar(registro, id, 2) };
    // Sin texto legible.
    expect(fila.cifrado).not.toContain('secreto');
    // Vuelve igual.
    expect(await c.descifrar(fila)).toEqual(registro);
    // Otro id.
    const otroId = await c.idOpaco('movimiento:otro');
    // Versión, id, texto o contenido cambiados.
    for (const mala of [{ ...fila, version: 3 }, { ...fila, id: otroId }, { ...fila, cifrado: 'x' }, { ...fila, cifrado: await c.cifrar(registro, otroId, 2), id: otroId }]) {
      // Todos fallan.
      await expect(c.descifrar(mala)).rejects.toMatchObject({ motivo: 'dato-ilegible' });
    }
    // Con otro usuario también.
    await expect((await crearCifrador(llave, 'v')).descifrar(fila)).rejects.toMatchObject({ motivo: 'dato-ilegible' });
  });

  // Versión nueva.
  test('una versión de contenido mayor pide actualizar', async () => {
    // Llave.
    const llave = await llaves.crearLlaveDatos();
    // Cifrador.
    const c = await crearCifrador(llave, 'u');
    // Id.
    const id = await c.idOpaco('movimiento:m');
    // Piezas de cifrado.
    const { cifrarTexto, aBase64 } = jest.requireActual<typeof import('@/features/seguridad/cifrado')>('@/features/seguridad/cifrado');
    // Contenido de versión 2.
    const b = await cifrarTexto(llave, JSON.stringify({ v: 2 }), `auren-sync-v1|registro|u|${id}|1`);
    // Pide actualizar.
    await expect(c.descifrar({ id, version: 1, seq: 1, cifrado: `${aBase64(b.iv)}.${aBase64(b.datos)}` })).rejects.toMatchObject({ motivo: 'version-nueva' });
  });

  // Llaves.
  test('derivar, envolver y desenvolver', async () => {
    // Correo con mayúsculas y espacios.
    const uno = await llaves.derivarDeContrasena(' Ana@Ejemplo.com ', 'una frase larga');
    // Correo limpio.
    const igual = await llaves.derivarDeContrasena('ana@ejemplo.com', 'una frase larga');
    // Misma contraseña para el servidor.
    expect(uno.acceso).toBe(igual.acceso);
    // En base64url.
    expect(uno.acceso).toMatch(/^[\w-]{43}$/);
    // Llave de datos.
    const datos = await llaves.crearLlaveDatos();
    // Como texto.
    const texto = await llaves.exportarLlaveDatos(datos);
    // Envuelta con la contraseña.
    const porContrasena = await llaves.envolverConContrasena(uno.envoltura, datos, 'u');
    // Se recupera.
    expect(await llaves.exportarLlaveDatos(await llaves.desenvolverConContrasena(igual.envoltura, porContrasena, 'u'))).toBe(texto);
    // Con otro usuario no.
    await expect(llaves.desenvolverConContrasena(igual.envoltura, porContrasena, 'v')).rejects.toBeTruthy();
    // Código.
    const codigo = llaves.crearCodigoRecuperacion();
    // Envuelta con el código.
    const porCodigo = await llaves.envolverConRecuperacion(codigo, datos, 'u');
    // Se recupera escribiéndolo a mano.
    expect(await llaves.exportarLlaveDatos(await llaves.desenvolverConRecuperacion(codigo.toLowerCase().replace(/-/g, ' '), porCodigo, 'u'))).toBe(texto);
    // Con otro código no.
    await expect(llaves.desenvolverConRecuperacion(llaves.crearCodigoRecuperacion(), porCodigo, 'u')).rejects.toBeTruthy();
    // Exportar e importar.
    expect(await llaves.exportarLlaveDatos(await llaves.importarLlaveDatos(texto))).toBe(texto);
  });

  // Textos.
  test('código de recuperación y contraseña débil', () => {
    // Formato del código.
    expect(llaves.crearCodigoRecuperacion()).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    // Letras confundibles.
    expect(llaves.limpiarCodigoRecuperacion(`o i l ${'a'.repeat(29)}`)).toBe('011A-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA');
    // Letra no permitida.
    expect(llaves.limpiarCodigoRecuperacion('U'.repeat(32))).toBeNull();
    // Demasiado corto.
    expect(llaves.limpiarCodigoRecuperacion('AAAA')).toBeNull();
    // Contraseñas débiles.
    for (const mala of ['corta', '1234567890', 'aaaaaaaaaaaa', 'password123', 'marta.lopez1']) expect(llaves.problemaContrasenaSync(mala, 'marta.lopez@x.com')).not.toBeNull();
    // Una buena.
    expect(llaves.problemaContrasenaSync('tres tristes tigres', 'marta@x.com')).toBeNull();
  });
});

// Primera vez.
describe('primera vez', () => {
  // Lo de la nube.
  const nube = (): DatosSincronizables => ({ ...vacios(), cuentas: [cuenta('N', 95, { iban: 'ES11 2222' })], recurrentes: [{ id: 'RN', tipo: 'gasto', nombre: 'Luz', importe: 30, categoriaId: 'propia-N', cuentaId: 'N', diaDelMes: 3 }], categoriasPropias: [{ id: 'propia-N', nombre: 'Cañas', icono: 'star', color: '#000', tipo: 'gasto' }], movimientos: [gasto('MN', 5, { cuentaId: 'N' })], moneda: 'USD' });
  // Lo de aquí: lo mismo con otros ids, más un segundo café.
  const aqui = (): DatosSincronizables => ({ ...vacios(), cuentas: [cuenta('L', 61, { iban: 'es112222', nombre: 'Nómina' })], recurrentes: [{ id: 'RL', tipo: 'gasto', nombre: ' luz ', importe: 30, categoriaId: 'propia-L', cuentaId: 'L', diaDelMes: 3 }], categoriasPropias: [{ id: 'propia-L', nombre: 'canas', icono: 'star', color: '#000', tipo: 'gasto' }], movimientos: [gasto('a', 5, { cuentaId: 'L' }), gasto('b', 5, { cuentaId: 'L' }), gasto('fijo-RL-2026-12', 30, { cuentaId: 'L', recurrenteId: 'RL', categoriaId: 'propia-L', nota: 'Luz' }), gasto('z', 1, { cuentaId: 'L', automatico: 'intereses', tipo: 'ingreso', nota: 'int' })], presupuestos: [{ categoriaId: 'propia-L', limite: 9 }] });

  // Empareja.
  test('empareja, reasigna ids y no duplica', () => {
    // Compara.
    const { unidos, resumen } = compararConNube(aqui(), nube());
    // Una cuenta.
    expect(unidos.cuentas.map((c) => c.id)).toEqual(['N']);
    // Ids de la nube y fijos.
    expect(unidos.movimientos.map((m) => m.id).sort()).toEqual(['MN', 'b', 'fijo-RN-2026-12', 'intereses-N-2026-12']);
    // Referencias reasignadas.
    expect(unidos.movimientos.every((m) => m.cuentaId === 'N')).toBe(true);
    // Presupuesto reasignado.
    expect(unidos.presupuestos).toEqual([{ categoriaId: 'propia-N', limite: 9 }]);
    // Ajuste de la nube.
    expect(unidos.moneda).toBe('USD');
    // Recuento de movimientos.
    expect(resumen.porTipo.movimiento).toMatchObject({ nuevosAqui: 3, yaEstaban: 1, soloNube: 0 });
    // Recuento de cuentas.
    expect(resumen.porTipo.cuenta.yaEstaban).toBe(1);
    // Repetirlo no añade nada.
    const otra = compararConNube(unidos, nube());
    // No añade nada.
    expect(canonico(otra.unidos)).toBe(canonico(unidos));
  });

  // Diferencias reales.
  test('saldo inicial distinto y ajustes distintos: queda la nube y se avisa', () => {
    // Aquí.
    const local = { ...vacios(), cuentas: [cuenta('N', 10)], moneda: 'GBP' as const };
    // Allí.
    const remoto = { ...vacios(), cuentas: [cuenta('N', 20)], moneda: 'USD' as const };
    // Compara.
    const { unidos, resumen } = compararConNube(local, remoto);
    // Queda la nube y dos avisos.
    expect([unidos.cuentas[0].saldo, unidos.moneda, resumen.total.conflictos]).toEqual([20, 'USD', 2]);
    // El campo es el saldo inicial.
    expect(unidos.conflictos.find((c) => c.tipo === 'cuenta')!.campos).toEqual(['saldoInicial']);
    // Sin repetir avisos.
    expect(compararConNube(unidos, remoto).unidos.conflictos).toHaveLength(2);
  });

  // De la primera vez al motor.
  test('tras unir, el motor no genera conflictos', async () => {
    // Servidor.
    const s = new ServidorEnMemoria();
    // Primer aparato.
    const uno = aparato(s, 'uno');
    // Segundo.
    const dos = aparato(s, 'dos');
    // Datos de la nube.
    uno.datos = nube();
    // Sube.
    await uno.motor.sincronizar();
    // Une.
    dos.datos = compararConNube(aqui(), uno.datos).unidos;
    // Sincroniza.
    await dos.motor.sincronizar();
    // Sin avisos.
    expect(dos.datos.conflictos).toEqual([]);
    // Baja el otro.
    await uno.motor.sincronizar();
    // Iguales.
    expect(canonico(uno.datos)).toBe(canonico(dos.datos));
  });
});

// Inversiones de las carteras.
describe('inversiones', () => {
  // Inversión inventada.
  const inversion = (id: string, extra: object = {}) => ({ id, cuentaId: 'c', nombre: 'Fondo', tipo: 'fondo' as const, participaciones: null as number | null, valorReferencia: 100, fechaReferencia: '2027-01-01', ...extra });

  // Ida y vuelta, y sin su cuenta.
  test('viajan como registros y sin cuenta se quitan', () => {
    // Datos con una inversión.
    const d = { ...vacios(), cuentas: [cuenta('c', 0)], posiciones: [inversion('p')] };
    // A registros y vuelta.
    expect(aDatos(aRegistros(d, {}), vacios()).posiciones).toEqual(d.posiciones);
    // Sin la cuenta, fuera.
    expect(normalizar({ ...d, cuentas: [] }).posiciones).toEqual([]);
  });

  // El nombre del informe.
  test('el nombre del informe viaja y no choca con un cambio de nombre en otro dispositivo', () => {
    // Una importada.
    const d = { ...vacios(), cuentas: [cuenta('c', 0)], posiciones: [inversion('p', { nombreInforme: 'Fondo del informe' })] };
    // Ida y vuelta por los registros.
    expect(aDatos(aRegistros(d, {}), vacios()).posiciones).toEqual(d.posiciones);
    // Aquí se renombra y en el otro dispositivo se vuelve a importar (apunta el campo).
    const base = { ...inversion('p') };
    const r = unir('posicion', base, { ...base, nombre: 'Mi fondo' }, { ...base, nombreInforme: 'Fondo del informe' });
    // Quedan las dos cosas y sin conflicto.
    expect(r).toMatchObject({ datos: { nombre: 'Mi fondo', nombreInforme: 'Fondo del informe' } });
    expect(r.choque).toBeFalsy();
  });

  // El valor viaja con su fecha.
  test('valor y fecha van juntos: gana la fecha mayor', () => {
    // Base.
    const base = inversion('p');
    // Aquí, más nuevo; allí, otro valor más viejo.
    const r = unir('posicion', base, { ...base, valorReferencia: 120, fechaReferencia: '2027-01-05' }, { ...base, valorReferencia: 110, fechaReferencia: '2027-01-03' });
    // Gana el de aquí, sin aviso.
    expect([r.datos!.valorReferencia, r.datos!.fechaReferencia, r.choque]).toEqual([120, '2027-01-05', null]);
  });

  // Participaciones calculadas en los dos.
  test('participaciones que los dos calcularon: quedan las del servidor sin conflicto', () => {
    // Base sin ellas.
    const base = inversion('p');
    // Cada uno las suyas.
    const r = unir('posicion', base, { ...base, participaciones: 10, estimadas: true }, { ...base, participaciones: 11 });
    // Las del servidor, con su marca (ninguna).
    expect([r.datos!.participaciones, r.datos!.estimadas, r.choque]).toEqual([11, undefined, null]);
    // Si ya se sabían, es un conflicto de verdad.
    const sabida = { ...base, participaciones: 5 };
    // Los dos las cambian.
    expect(unir('posicion', sabida, { ...sabida, participaciones: 6 }, { ...sabida, participaciones: 7 }).choque?.campos).toEqual(['participaciones']);
  });

  // Primera vez.
  test('la primera vez empareja por cuenta e ISIN (o nombre) y traduce la cuenta', () => {
    // Nube.
    const nube = { ...vacios(), cuentas: [cuenta('N', 0, { iban: 'ES11 2222' })], posiciones: [inversion('PN', { cuentaId: 'N', isin: 'US0378331005' }), inversion('QN', { cuentaId: 'N', nombre: 'Fijo' })] };
    // Aquí: los mismos con otros ids, y uno más.
    const aqui = { ...vacios(), cuentas: [cuenta('L', 0, { iban: 'es112222' })], posiciones: [inversion('PL', { cuentaId: 'L', isin: 'US0378331005', nombre: 'Otro nombre' }), inversion('QL', { cuentaId: 'L', nombre: ' fijo ' }), inversion('RL', { cuentaId: 'L', nombre: 'Nuevo' })] };
    // Compara.
    const { unidos, resumen } = compararConNube(aqui, nube);
    // Ids de la nube más el nuevo.
    expect(unidos.posiciones.map((p) => [p.id, p.cuentaId])).toEqual([['PN', 'N'], ['QN', 'N'], ['RL', 'N']]);
    // Recuento.
    expect(resumen.porTipo.posicion).toMatchObject({ nuevosAqui: 1, yaEstaban: 2, soloNube: 0 });
  });

  // Renombrada solo en un dispositivo.
  test('la primera vez no duplica la renombrada en un solo dispositivo: la reconoce por el nombre del informe', () => {
    // Nube: tal como se importó.
    const nube = { ...vacios(), cuentas: [cuenta('c', 0)], posiciones: [inversion('PN', { nombre: 'Miscellaneous', nombreInforme: 'Miscellaneous' })] };
    // Aquí: renombrada a mano.
    const aqui = { ...vacios(), cuentas: [cuenta('c', 0)], posiciones: [inversion('PL', { nombre: 'Lo demás', nombreInforme: 'Miscellaneous' })] };
    // Compara.
    const { unidos, resumen } = compararConNube(aqui, nube);
    // Una sola, con el id de la nube.
    expect(unidos.posiciones.map((p) => p.id)).toEqual(['PN']);
    // Nada nuevo.
    expect(resumen.porTipo.posicion).toMatchObject({ nuevosAqui: 0, yaEstaban: 1, soloNube: 0 });
  });
});

// Actualizar la app cuando otra versión más nueva ya había subido tipos que no conocía.
describe('tipos nuevos tras actualizar', () => {
  // Inversión inventada.
  const inversion = (id: string, cuentaId = 'c') => ({ id, cuentaId, nombre: `Fondo ${id}`, tipo: 'fondo' as const, participaciones: null, valorReferencia: 100, fechaReferencia: '2026-12-01' });

  // Un dispositivo nuevo (uno) sube; otro (viejo) queda como lo dejaría la 2.0: base completa, sin posiciones ni marca.
  async function escenario() {
    // Servidor común.
    const s = new ServidorEnMemoria();
    // El que ya está actualizado.
    const uno = aparato(s, 'uno');
    // Dos cuentas y tres inversiones.
    uno.datos = { ...vacios(), cuentas: [cuenta('c', 100), cuenta('d', 5)], posiciones: [inversion('p1'), inversion('p2'), inversion('p3', 'd')] };
    // Sube.
    await uno.motor.sincronizar();
    // El otro lo baja todo.
    const previo = aparato(s, 'dos');
    // Lo baja.
    await previo.motor.sincronizar();
    // Vuelve a arrancar con el estado y los datos como los deja la 2.0.
    const dos = aparato(s, 'dos');
    // El estado guardado.
    const estado = structuredClone(previo.estado as EstadoMotor);
    // La 2.0 no apuntaba los tipos.
    delete estado.tipos;
    // Se le pone.
    dos.estado = estado;
    // Y los datos sin inversiones.
    dos.datos = { ...structuredClone(previo.datos), posiciones: [] };
    // Los tres.
    return { s, uno, dos };
  }

  // Varias inversiones.
  test('baja lo que no aplicó, sin subir ni borrar nada ni crear avisos', async () => {
    // Los tres.
    const { s, uno, dos } = await escenario();
    // Último cambio de la nube.
    const antes = await s.ultimo();
    // Sincroniza el que venía de la 2.0.
    await dos.motor.sincronizar();
    // Están las tres.
    expect(dos.datos.posiciones.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    // Sin avisos.
    expect(dos.datos.conflictos).toEqual([]);
    // No se ha subido nada.
    expect(await s.ultimo()).toBe(antes);
    // Iguales en los dos.
    expect(canonico(dos.datos)).toBe(canonico(uno.datos));
    // Al día.
    expect(dos.motor.estado()).toMatchObject({ fase: 'sincronizado', pendientes: 0 });
    // La revisión queda hecha.
    expect(dos.estado).not.toHaveProperty('recienEntendidos');
  });

  // Cuenta borrada en medio.
  test('si aquí se borró una cuenta sin subirlo, sus inversiones se borran y las demás vuelven', async () => {
    // Los dos aparatos.
    const { uno, dos } = await escenario();
    // Se borra la segunda cuenta.
    dos.datos.cuentas = dos.datos.cuentas.filter((c) => c.id !== 'd');
    // Sincroniza el que venía de la 2.0.
    await dos.motor.sincronizar();
    // Sincroniza el actualizado.
    await uno.motor.sincronizar();
    // Lo mismo en los dos.
    for (const a of [uno, dos]) expect([a.datos.cuentas.map((c) => c.id), a.datos.posiciones.map((p) => p.id), a.datos.conflictos]).toEqual([['c'], ['p1', 'p2'], []]);
  });

  // El diario de la 2.0 (se cerró a medias) tampoco puede dar nada por escrito.
  test('el diario a medias de la 2.0 no convierte una inversión en borrada', async () => {
    // Servidor y el que actualiza.
    const { s, dos } = await escenario();
    // Estado de la 2.0.
    const estado = dos.estado as EstadoMotor;
    // Una inversión.
    const remoto = estado.base['posicion:p1'];
    // Aún no estaba en la base...
    delete estado.base['posicion:p1'];
    // ...ni se había avanzado.
    estado.cursor = 0;
    // Pero sí en el diario.
    estado.enCurso = { 'fusion:posicion:p1': remoto, 'antes:posicion:p1': { ...remoto, datos: null }, 'hecho:posicion:p1': { ...remoto, datos: null } };
    // Último cambio de la nube.
    const antes = await s.ultimo();
    // Sincroniza el que venía de la 2.0.
    await dos.motor.sincronizar();
    // Aparece.
    expect(dos.datos.posiciones.map((p) => p.id)).toContain('p1');
    // No se ha subido nada.
    expect(await s.ultimo()).toBe(antes);
  });

  // La 2.0 creaba un aviso de «borrado» al bajar una edición de algo que no aplicaba.
  test('el aviso falso que creó la 2.0 desaparece de los dos', async () => {
    // Los dos aparatos.
    const { uno, dos } = await escenario();
    // El aviso tal como lo crea la 2.0.
    const falso = { id: 'f', clase: 'borrado' as const, tipo: 'posicion' as const, registroId: 'p1', campos: [], aplicada: { dispositivo: 'dos', datos: null }, descartada: { dispositivo: 'uno', datos: { ...inversion('p1') } }, fecha: '2026-12-22T10:00:00.000Z' };
    // Está en sus datos.
    dos.datos.conflictos = [falso];
    // Sincroniza el que venía de la 2.0.
    await dos.motor.sincronizar();
    // Sincroniza el actualizado.
    await uno.motor.sincronizar();
    // Ni aviso ni pérdida.
    expect([uno.datos.conflictos, dos.datos.conflictos, dos.datos.posiciones.length]).toEqual([[], [], 3]);
  });

  // Quien ya entendía los tipos no retrocede.
  test('un estado al día, o sin registros nuevos, conserva el cursor', () => {
    // Base con una inversión.
    const base = baseDe({ ...vacios(), posiciones: [inversion('p1')] });
    // Estado al día.
    const estado: EstadoMotor = { usuarioId: 'u', cursor: 9, base, enCurso: {}, ultimaSync: null, tipos: [...TIPOS_CONOCIDOS] };
    // No se toca.
    expect(ponerAlDia(estado)).toBe(estado);
    // De la 2.0 sin tipos nuevos en la base.
    const sinNada = ponerAlDia({ ...estado, tipos: undefined, base: baseDe({ ...vacios(), cuentas: [cuenta('c', 1)] }) });
    // Conserva el cursor.
    expect([sinNada.cursor, Object.keys(sinNada.base).includes('cuenta:c'), sinNada.recienEntendidos]).toEqual([9, true, undefined]);
    // De la 2.0 con una inversión.
    const viejo = ponerAlDia({ ...estado, tipos: undefined });
    // Retrocede.
    expect([viejo.cursor, viejo.base['posicion:p1'], viejo.recienEntendidos]).toEqual([0, undefined, ['posicion', 'transferencia']]);
    // Aplicarlo otra vez no cambia nada.
    expect(ponerAlDia(viejo)).toBe(viejo);
  });
});

// Transferencias entre cuentas (2.2).
describe('transferencias', () => {
  // Transferencia inventada, de «c» a «d».
  const paso = (id: string, importe: number, extra: object = {}) => ({ id, importe, fecha: '2026-12-01', desdeId: 'c' as string | null, hastaId: 'd' as string | null, nota: '', ...extra });
  // Dos cuentas con su saldo.
  const dos_ = (c = 70, d = 35) => [cuenta('c', c), cuenta('d', d, { nombre: 'Ahorro' })];
  // Saldos de un aparato.
  const saldos = (a: { datos: DatosSincronizables }) => a.datos.cuentas.map((x) => x.saldo);

  // Ida y vuelta.
  test('viajan como registros y los saldos se reconstruyen igual', () => {
    // Saldos ya con las transferencias hechas, más un movimiento.
    const d = { ...vacios(), cuentas: dos_(), movimientos: [gasto('m', 0.1)], transferencias: [paso('t1', 0.1), paso('t2', 30, { nota: 'Hucha' })] };
    // A registros.
    const r = aRegistros(d, {});
    // El saldo inicial descuenta las dos cosas, en céntimos.
    expect([r.get('cuenta:c')!.datos!.saldoInicial, r.get('cuenta:d')!.datos!.saldoInicial]).toEqual([100.2, 4.9]);
    // Al volver queda igual.
    expect(canonico(aDatos(r, vacios()))).toBe(canonico(d));
  });

  // Sin una cuenta.
  test('normalizar vacía el lado de la cuenta que no está y quita la que se queda sin ninguna', () => {
    // Una cuenta menos.
    expect(normalizar({ ...vacios(), cuentas: [cuenta('d', 1)], transferencias: [paso('t', 1)] }).transferencias).toEqual([paso('t', 1, { desdeId: null })]);
    // Ninguna.
    expect(normalizar({ ...vacios(), transferencias: [paso('t', 1)] }).transferencias).toEqual([]);
  });

  // Fusión.
  test('origen y destino se fusionan por separado, pero nunca quedan iguales', () => {
    // Base de A a B.
    const b = paso('t', 1, { desdeId: 'A', hastaId: 'B' });
    // Cambios distintos: se juntan.
    expect(unir('transferencia', b, { ...b, desdeId: 'C' }, { ...b, importe: 2 })).toEqual({ datos: { ...b, desdeId: 'C', importe: 2 }, choque: null });
    // Aquí cambia el destino a C y allí el origen: quedaría de C a C.
    const r = unir('transferencia', b, { ...b, hastaId: 'C' }, { ...b, desdeId: 'C' });
    // Mandan las dos del servidor y se avisa de las dos.
    expect([r.datos!.desdeId, r.datos!.hastaId, r.choque]).toEqual(['C', 'B', { clase: 'edicion', campos: ['desdeId', 'hastaId'] }]);
  });

  // Recuperar la otra versión.
  test('al recuperar la otra versión nunca queda de una cuenta a ella misma', async () => {
    // Los dos, con una transferencia de «c» a «d» y una tercera cuenta.
    const { uno, dos } = await pareja({ ...vacios(), cuentas: [...dos_(70, 30), cuenta('e', 0, { nombre: 'Otra' })], transferencias: [paso('t1', 30)] });
    // Uno cambia el origen a «e»; el otro, el origen a «d» y el destino a «e» (ya sincronizados sus saldos).
    uno.datos = { ...uno.datos, cuentas: [cuenta('c', 100), uno.datos.cuentas[1], cuenta('e', -30, { nombre: 'Otra' })], transferencias: [paso('t1', 30, { desdeId: 'e' })] };
    dos.datos = { ...dos.datos, cuentas: [cuenta('c', 100), cuenta('d', -30, { nombre: 'Ahorro' }), cuenta('e', 30, { nombre: 'Otra' })], transferencias: [paso('t1', 30, { desdeId: 'd', hastaId: 'e' })] };
    // Sincronizan.
    for (const a of [uno, dos, uno]) await a.motor.sincronizar();
    // Se elige la versión que se quedó fuera.
    dos.motor.resolverConflicto(dos.datos.conflictos[0].id, 'descartada');
    // Quedan dos cuentas distintas.
    const [x] = dos.datos.transferencias;
    expect(x.desdeId).not.toBe(x.hastaId);
    // Y el dinero total no cambia.
    expect(saldos(dos).reduce((s, v) => s + v, 0)).toBe(100);
  });

  // Primera vez.
  test('la primera vez empareja por fecha, importe, cuentas y nota, y traduce las cuentas', () => {
    // Nube.
    const nube = { ...vacios(), cuentas: [cuenta('N', 70, { iban: 'ES11' }), cuenta('M', 35, { iban: 'ES22' })], transferencias: [paso('TN', 30, { desdeId: 'N', hastaId: 'M' })] };
    // Aquí, la misma con otros ids y una más.
    const aqui = { ...vacios(), cuentas: [cuenta('c', 65, { iban: 'ES11' }), cuenta('d', 40, { iban: 'ES22' })], transferencias: [paso('TL', 30), paso('TL2', 5)] };
    // Compara.
    const { unidos, resumen } = compararConNube(aqui, nube);
    // Sin duplicar y con las cuentas de la nube.
    expect(unidos.transferencias.map((x) => [x.id, x.desdeId, x.hastaId])).toEqual([['TN', 'N', 'M'], ['TL2', 'N', 'M']]);
    // Recuento.
    expect(resumen.porTipo.transferencia).toMatchObject({ nuevosAqui: 1, yaEstaban: 1, soloNube: 0 });
    // Los saldos suman la nueva.
    expect(unidos.cuentas.map((x) => x.saldo)).toEqual([65, 40]);
  });

  // Dos aparatos con las mismas dos cuentas.
  async function pareja(datos: DatosSincronizables = { ...vacios(), cuentas: dos_(100, 0) }) {
    // Servidor común.
    const s = new ServidorEnMemoria();
    // Los dos aparatos.
    const uno = aparato(s, 'uno');
    const dos = aparato(s, 'dos');
    // El primero sube.
    uno.datos = datos;
    await uno.motor.sincronizar();
    // El segundo baja.
    await dos.motor.sincronizar();
    // Los tres.
    return { s, uno, dos };
  }
  // Apunta una transferencia como lo hace la app.
  const apuntar = (a: { datos: DatosSincronizables }, x: ReturnType<typeof paso>) => {
    // Saldos y lista.
    a.datos = { ...a.datos, cuentas: aplicarTransferenciaACuentas(a.datos.cuentas, x, 1), transferencias: [...a.datos.transferencias, x] };
  };

  // Dos a la vez.
  test('dos transferencias hechas a la vez en dos dispositivos suman las dos', async () => {
    // Los dos.
    const { uno, dos } = await pareja();
    // Cada uno la suya.
    apuntar(uno, paso('t1', 10));
    apuntar(dos, paso('t2', 5.5));
    // Sincronizan.
    for (const a of [uno, dos, uno]) await a.motor.sincronizar();
    // Las dos en los dos, sin avisos.
    for (const a of [uno, dos]) expect([saldos(a), a.datos.transferencias.length, a.datos.conflictos]).toEqual([[84.5, 15.5], 2, []]);
  });

  // La 2.1 no conoce el tipo.
  test('un dispositivo con la 2.1 no cambia el saldo inicial y al actualizarse queda bien, sin borrar nada', async () => {
    // Los dos, ya con una transferencia subida.
    const { s, uno, dos } = await pareja({ ...vacios(), cuentas: dos_(70, 30), transferencias: [paso('t1', 30)] });
    // Como lo deja la 2.1: sin transferencias, con los saldos sin ellas y sin el tipo entre los que entiende.
    const viejo = aparato(s, 'dos');
    viejo.estado = { ...structuredClone(dos.estado as EstadoMotor), tipos: TIPOS_CONOCIDOS.filter((t) => t !== 'transferencia') };
    viejo.datos = { ...structuredClone(dos.datos), cuentas: dos_(100, 0), transferencias: [] };
    // Lo que subiría la 2.1 es el mismo saldo inicial.
    expect(['c', 'd'].map((id) => aRegistros(viejo.datos, viejo.estado!.base).get(`cuenta:${id}`)!.datos!.saldoInicial)).toEqual([100, 0]);
    // Apunta un gasto antes de actualizarse.
    viejo.datos = { ...viejo.datos, cuentas: [cuenta('c', 99), viejo.datos.cuentas[1]], movimientos: [gasto('m', 1)] };
    // Último cambio de la nube.
    const antes = await s.ultimo();
    // Actualizado: sincroniza.
    await viejo.motor.sincronizar();
    await uno.motor.sincronizar();
    // Saldos correctos en los dos, con la transferencia y el gasto, sin avisos.
    for (const a of [uno, viejo]) expect([saldos(a), a.datos.transferencias.map((x) => x.id), a.datos.conflictos]).toEqual([[69, 30], ['t1'], []]);
    // Solo se ha subido el gasto.
    expect((await s.ultimo()) - antes).toBe(1);
  });

  // Borrar una cuenta mientras se edita.
  test('borrar una cuenta en un dispositivo mientras otro edita la transferencia', async () => {
    // Los dos, con una transferencia de 30.
    const { uno, dos } = await pareja({ ...vacios(), cuentas: dos_(70, 30), transferencias: [paso('t1', 30)] });
    // Uno borra la cuenta de origen (como la app).
    uno.datos = normalizar({ ...uno.datos, cuentas: uno.datos.cuentas.filter((x) => x.id !== 'c') });
    // El otro cambia el importe a 40.
    dos.datos = { ...dos.datos, cuentas: dos_(60, 40), transferencias: [paso('t1', 40)] };
    // Sincronizan.
    for (const a of [uno, dos, uno]) await a.motor.sincronizar();
    // La otra cuenta recibe los 40, la transferencia queda con un lado vacío y los dos coinciden.
    for (const a of [uno, dos]) expect([a.datos.cuentas.map((x) => [x.id, x.saldo]), a.datos.transferencias]).toEqual([[['d', 40]], [paso('t1', 40, { desdeId: null })]]);
  });
});

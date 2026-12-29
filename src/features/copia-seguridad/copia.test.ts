// Pruebas automáticas de la copia de seguridad.

// Datos iniciales de la app (todo vacío).
import { DATOS_INICIALES, type DatosGuardados } from '@/datos/almacen';
// Secciones básicas del reparto.
import { seccionesBasicas } from '@/features/reparto/tipos';
// Conversión de bytes a Base64 (la misma que usa la app).
import { aBase64 } from '@/features/seguridad/cifrado';
// Funciones a probar.
import { copiaCifrada, crearTextoCopia, crearTextoCopiaCifrada, ErrorContrasenaCopia, leerCopia, leerCopiaSinCifrar, nombreArchivoCopia } from './copia';
// JPEG de prueba (con cabecera de tamaño).
import { jpegDePrueba } from '@/features/tickets/jpegDePrueba';

// Datos de prueba: una cuenta, un movimiento y un sueldo, en dólares y con un reparto propio.
const DATOS: DatosGuardados = {
  ...DATOS_INICIALES, // Partimos de los datos iniciales.
  cuentas: [{ id: 'c1', nombre: 'Nómina', banco: 'Banco', tipo: 'corriente', saldo: 1500.5, color: '#000000' }], // Una cuenta.
  movimientos: [
    { id: 'm1', tipo: 'gasto', importe: 20, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: 'c1', nota: '', recurrenteId: null },
  ], // Un movimiento.
  recurrentes: [{ id: 'r1', tipo: 'ingreso', nombre: 'Sueldo', importe: 2000, categoriaId: 'nomina', cuentaId: 'c1', diaDelMes: 28 }], // Un sueldo.
  // Reparto propio con una sección personalizada "Viajes".
  reparto: [
    ...seccionesBasicas(55, 30, 10), // Secciones básicas.
    { id: 'viajes', nombre: 'Viajes', grupo: 'ahorro', porcentaje: 5, color: '#0891B2', personalizada: true }, // Sección propia.
  ],
  moneda: 'USD', // Dólares.
  apariencia: 'oscuro', // Modo oscuro.
};

// Pruebas de ida y vuelta.
describe('crearTextoCopia y leerCopia', () => {
  // Lo que se guarda es exactamente lo que se recupera.
  it('recupera exactamente los mismos datos', () => {
    // Creamos la copia.
    const texto = crearTextoCopia(DATOS, new Date('2026-12-01T10:00:00Z'));
    // La leemos.
    const leida = leerCopiaSinCifrar(texto);
    // Los datos coinciden.
    expect(leida.datos).toEqual(DATOS);
    // La fecha se conserva.
    expect(leida.fecha).toBe('2026-12-01T10:00:00.000Z');
  });
});

// Novedades de la 1.7 (formato 4): objetivos, presupuestos, Inicio, modo privado y fotos de los tickets.
describe('copias de la 1.7', () => {
  // Una foto JPEG mínima (empieza por FF D8 FF) en Base64.
  const JPEG = aBase64(jpegDePrueba());
  // Datos con todo lo nuevo.
  const NUEVOS: DatosGuardados = {
    ...DATOS, // Datos de prueba.
    movimientos: [{ ...DATOS.movimientos[0], tickets: ['foto-1'] }], // Un movimiento con una foto.
    recurrentes: [{ ...DATOS.recurrentes[0] }, { id: 'r2', tipo: 'gasto', nombre: 'Netflix', importe: 13.99, categoriaId: 'suscripciones', cuentaId: 'c1', diaDelMes: 5, comercio: 'netflix' }], // Un fijo de suscripción.
    objetivos: [
      { id: 'o1', nombre: 'Viaje', icono: 'airplane', color: '#DB2777', meta: 3000, fecha: '2027-06-30', cuentaId: null, ahorrado: 500, hito: 0, creado: '2026-12-01' },
    ], // Un objetivo.
    presupuestos: [{ categoriaId: 'ocio', limite: 80 }], // Un presupuesto.
    suscripcionesIgnoradas: ['spotify premium'], // Una suscripción descartada.
    inicio: { orden: ['cuentas', 'total', 'accesos', 'mes', 'objetivos', 'baldosas', 'nota'], ocultos: ['nota'] }, // Inicio cambiado.
    privadoAlAbrir: true, // Modo privado al abrir.
  };
  // Ida y vuelta con fotos.
  it('guarda y recupera todo lo nuevo, también las fotos', () => {
    // Copia con una foto.
    const leida = leerCopiaSinCifrar(crearTextoCopia(NUEVOS, new Date('2026-12-03T10:00:00Z'), [{ id: 'foto-1', jpeg: JPEG }]));
    // Los datos coinciden.
    expect(leida.datos).toEqual(NUEVOS);
    // La foto también.
    expect(leida.adjuntos).toEqual([{ id: 'foto-1', jpeg: JPEG }]);
  });
  // Fotos trucadas o que no usa ningún movimiento se descartan sin romper la copia.
  it('descarta las fotos que no son JPEG, no se usan o tienen un id raro', () => {
    // Fotos: una buena, una que no es JPEG, una que nadie usa y una con id peligroso.
    const adjuntos = [
      { id: 'foto-1', jpeg: JPEG }, // Buena.
      { id: 'foto-1', jpeg: JPEG }, // Repetida.
      { id: 'sin-uso', jpeg: JPEG }, // Ningún movimiento la usa.
      { id: '../config', jpeg: JPEG }, // Id peligroso.
    ];
    // Copia con un movimiento que usa foto-1 y la foto falsa.
    const copia = JSON.parse(crearTextoCopia(NUEVOS, new Date(), adjuntos));
    // Añadimos una "foto" que en realidad es un texto.
    copia.adjuntos.push({ id: 'foto-2', jpeg: aBase64(new TextEncoder().encode('<script>')) });
    // El movimiento dice usar también foto-2 y un id raro.
    copia.datos.movimientos[0].tickets = ['foto-1', 'foto-2', '__proto__', 'foto-1'];
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // Solo queda la foto buena.
    expect(leida.adjuntos).toEqual([{ id: 'foto-1', jpeg: JPEG }]);
    // Y el movimiento conserva solo las fotos que llegan (foto-2 no era válida: se quita), sin repetir.
    expect(leida.datos.movimientos[0].tickets).toEqual(['foto-1']);
  });
  // Una foto "bomba" (muchos píxeles en pocos bytes) no se recupera (pentest 1.7).
  it('descarta las fotos con demasiados píxeles y las quita de su movimiento', () => {
    // Copia con la foto buena y una de 16000 × 16000 px.
    const copia = JSON.parse(crearTextoCopia(NUEVOS, new Date(), [{ id: 'foto-1', jpeg: aBase64(jpegDePrueba(16000, 16000)) }]));
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // No llega ninguna foto...
    expect(leida.adjuntos).toEqual([]);
    // ...y el movimiento ya no apunta a ella.
    expect(leida.datos.movimientos[0].tickets).toBeUndefined();
  });
  // Objetivos y presupuestos dañados se descartan o se corrigen.
  it('limpia objetivos, presupuestos y el diseño de Inicio', () => {
    // Copia con datos raros.
    const copia = JSON.parse(crearTextoCopia(NUEVOS, new Date()));
    // Un objetivo sin meta y otro con icono y color raros.
    copia.datos.objetivos.push({ id: 'o2', nombre: 'Malo', meta: 'mucho' }, { id: 'o3', nombre: 'Raro', meta: 100, icono: 'bomba', color: 'red', hito: 33 });
    // Un presupuesto negativo y uno repetido.
    copia.datos.presupuestos.push({ categoriaId: 'cine', limite: -5 }, { categoriaId: 'ocio', limite: 10 });
    // Un diseño de Inicio que intenta ocultar el asistente.
    copia.datos.inicio = { orden: 'nada', ocultos: ['baldosas'] };
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // El objetivo sin meta desaparece; el raro se corrige.
    expect(leida.datos.objetivos.map((o) => o.id)).toEqual(['o1', 'o3']);
    // Icono, color y hito corregidos.
    expect(leida.datos.objetivos[1]).toMatchObject({ icono: 'airplane', color: '#0891B2', hito: 0, ahorrado: 0, fecha: null });
    // Solo el presupuesto bueno.
    expect(leida.datos.presupuestos).toEqual([{ categoriaId: 'ocio', limite: 80 }]);
    // Inicio como siempre y sin ocultar el asistente.
    expect(leida.datos.inicio).toEqual(DATOS_INICIALES.inicio);
  });
  // Una copia de la 1.6 (formato 3) se lee con las novedades vacías.
  it('lee copias antiguas sin las novedades', () => {
    // Copia en formato 3 sin los campos nuevos.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Versión 3.
    copia.version = 3;
    // Sin campos nuevos ni fotos.
    for (const campo of ['objetivos', 'presupuestos', 'suscripcionesIgnoradas', 'inicio', 'privadoAlAbrir']) delete copia.datos[campo];
    // Sin fotos.
    delete copia.adjuntos;
    // Se lee con los valores de siempre.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // Todo igual que los datos de prueba (que llevan los valores iniciales).
    expect(leida.datos).toEqual(DATOS);
    // Sin fotos.
    expect(leida.adjuntos).toEqual([]);
  });
});

// Copias cifradas con contraseña.
describe('copias cifradas', () => {
  // PBKDF2 con muchas vueltas tarda un poco.
  jest.setTimeout(30_000);
  // Ida y vuelta con la contraseña correcta; con otra o sin ella, error.
  it('solo se recuperan con la contraseña correcta y no dejan ver los datos', async () => {
    // Datos con un IBAN.
    const conIban: DatosGuardados = { ...DATOS, cuentas: [{ ...DATOS.cuentas[0], iban: 'ES9121000418450200051332' }] };
    // Creamos la copia cifrada.
    const texto = await crearTextoCopiaCifrada(conIban, new Date('2026-12-02T10:00:00Z'), 'mi contraseña segura');
    // Se reconoce como cifrada.
    expect(copiaCifrada(texto)).toBe(true);
    // No contiene ni el IBAN, ni el nombre de la cuenta, ni el saldo.
    expect(texto).not.toContain('ES9121');
    // Ni el nombre.
    expect(texto).not.toContain('Nómina');
    // Ni el saldo.
    expect(texto).not.toContain('1500.5');
    // Sin contraseña: error que pide la contraseña.
    await expect(leerCopia(texto)).rejects.toBeInstanceOf(ErrorContrasenaCopia);
    // Con otra contraseña: error de contraseña incorrecta.
    await expect(leerCopia(texto, 'otra contraseña')).rejects.toThrow('no es correcta');
    // Con la buena, los mismos datos.
    await expect(leerCopia(texto, 'mi contraseña segura')).resolves.toEqual({ datos: conIban, adjuntos: [], fecha: '2026-12-02T10:00:00.000Z' });
  });
  // Las copias antiguas sin cifrar se siguen leyendo con leerCopia.
  it('lee copias antiguas sin cifrar', async () => {
    // Copia sin cifrar.
    const texto = crearTextoCopia(DATOS, new Date('2026-12-01T10:00:00Z'));
    // No es cifrada.
    expect(copiaCifrada(texto)).toBe(false);
    // Se lee sin contraseña.
    await expect(leerCopia(texto)).resolves.toEqual({ datos: DATOS, adjuntos: [], fecha: '2026-12-01T10:00:00.000Z' });
  });
  // Un archivo trucado con muy pocas vueltas de PBKDF2 se rechaza.
  it('rechaza copias cifradas con parámetros trucados', async () => {
    // Copia cifrada normal.
    const copia = JSON.parse(await crearTextoCopiaCifrada(DATOS, new Date(), 'mi contraseña segura'));
    // Bajamos las vueltas a 1.
    copia.cifrado.iteraciones = 1;
    // Se rechaza como dañada.
    await expect(leerCopia(JSON.stringify(copia), 'mi contraseña segura')).rejects.toThrow('dañada');
  });
});

// Pruebas de archivos no válidos.
describe('leerCopia con archivos incorrectos', () => {
  // Un texto cualquiera no es una copia.
  it('rechaza un archivo que no es JSON', () => {
    expect(() => leerCopiaSinCifrar('hola')).toThrow('no es una copia');
  });
  // Un JSON de otra app tampoco.
  it('rechaza un JSON de otra app', () => {
    expect(() => leerCopiaSinCifrar(JSON.stringify({ app: 'otra', datos: {} }))).toThrow('no es una copia');
  });
  // Una copia sin la lista de movimientos está dañada.
  it('rechaza una copia incompleta', () => {
    // Quitamos los movimientos.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Borramos la lista.
    delete copia.datos.movimientos;
    // Debe fallar.
    expect(() => leerCopiaSinCifrar(JSON.stringify(copia))).toThrow('dañada');
  });
  // Un saldo que no es un número también.
  it('rechaza saldos que no son números', () => {
    // Estropeamos el saldo.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Lo cambiamos por un texto.
    copia.datos.cuentas[0].saldo = 'mucho';
    // Debe fallar.
    expect(() => leerCopiaSinCifrar(JSON.stringify(copia))).toThrow('dañada');
  });
  // Un color que no es '#RRGGBB' se sustituye (evita meter estilos raros con una copia trucada).
  it('sustituye colores con formato extraño', () => {
    // Copia normal.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Color trucado.
    copia.datos.cuentas[0].color = 'red; background: url(https://ejemplo.com)';
    // Se lee con el color de la marca.
    expect(leerCopiaSinCifrar(JSON.stringify(copia)).datos.cuentas[0].color).toBe('#0E7C66');
  });
  // Una copia de una versión futura no se lee.
  it('rechaza copias de versiones más nuevas', () => {
    // Subimos la versión.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Versión 99.
    copia.version = 99;
    // Debe fallar.
    expect(() => leerCopiaSinCifrar(JSON.stringify(copia))).toThrow('versión más nueva');
  });
});

// Copias trucadas a propósito (prueba de intrusión): no deben colgar la app ni colar datos.
describe('leerCopia con copias trucadas', () => {
  // Textos que no son texto se corrigen (si llegaran como objetos, la pantalla fallaría al dibujarlos).
  it('corrige nombres y notas que no son texto', () => {
    // Copia normal.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Nombre de la cuenta como objeto.
    copia.datos.cuentas[0].nombre = { malo: true };
    // Nota del movimiento como lista.
    copia.datos.movimientos[0].nota = ['a', 'b'];
    // Nombre del sueldo como número.
    copia.datos.recurrentes[0].nombre = 42;
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // El nombre de la cuenta pasa a "Sin nombre".
    expect(leida.datos.cuentas[0].nombre).toBe('Sin nombre');
    // La nota queda vacía.
    expect(leida.datos.movimientos[0].nota).toBe('');
    // El nombre del sueldo pasa a "Sin nombre".
    expect(leida.datos.recurrentes[0].nombre).toBe('Sin nombre');
  });
  // Un movimiento que no es ni gasto ni ingreso, o con una fecha rara, hace que la copia se rechace.
  it('rechaza movimientos con tipo o fecha inventados', () => {
    // Copia con un tipo inventado.
    const conTipo = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Tipo inventado.
    conTipo.datos.movimientos[0].tipo = 'robo';
    // Debe fallar.
    expect(() => leerCopiaSinCifrar(JSON.stringify(conTipo))).toThrow('dañada');
    // Copia con una fecha rara.
    const conFecha = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Fecha que no es AAAA-MM-DD.
    conFecha.datos.movimientos[0].fecha = '<img src=x>';
    // Debe fallar.
    expect(() => leerCopiaSinCifrar(JSON.stringify(conFecha))).toThrow('dañada');
  });
  // Los datos que la app no conoce se descartan, y "__proto__" no contamina los objetos de la app.
  it('descarta datos desconocidos y no se deja contaminar con __proto__', () => {
    // Copia normal.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Dato desconocido en una cuenta.
    copia.datos.cuentas[0].administrador = true;
    // Texto JSON con un "__proto__" escondido en un movimiento (así llegaría en un archivo real).
    const texto = JSON.stringify(copia).replace('"id":"m1"', '"id":"m1","__proto__":{"contaminado":true}');
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(texto);
    // El dato desconocido no está.
    expect('administrador' in leida.datos.cuentas[0]).toBe(false);
    // El movimiento solo tiene los datos que la app conoce.
    expect(Object.keys(leida.datos.movimientos[0]).sort()).toEqual(['categoriaId', 'cuentaId', 'fecha', 'id', 'importe', 'nota', 'recurrenteId', 'tipo']);
    // Ni el movimiento ni ningún otro objeto heredan "contaminado".
    expect((leida.datos.movimientos[0] as unknown as Record<string, unknown>).contaminado).toBeUndefined();
    // Ningún objeto de la app.
    expect(({} as Record<string, unknown>).contaminado).toBeUndefined();
  });
  // Valores fuera de rango se corrigen.
  it('corrige tipos de cuenta, días del mes e IBAN no válidos', () => {
    // Copia normal.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Tipo de cuenta inventado.
    copia.datos.cuentas[0].tipo = 'secreta';
    // IBAN con caracteres raros.
    copia.datos.cuentas[0].iban = '<script>alert(1)</script>';
    // Día del mes imposible.
    copia.datos.recurrentes[0].diaDelMes = 400;
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // Tipo "Otra".
    expect(leida.datos.cuentas[0].tipo).toBe('otra');
    // Sin IBAN.
    expect(leida.datos.cuentas[0].iban).toBeUndefined();
    // Día 1.
    expect(leida.datos.recurrentes[0].diaDelMes).toBe(1);
  });
});

// Pruebas de copias antiguas.
describe('leerCopia con copias de la versión 1', () => {
  // Las copias antiguas guardaban el reparto como un objeto y no tenían apariencia.
  it('adapta el reparto antiguo y pone la apariencia automática', () => {
    // Copia con el formato de la versión 1.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Versión 1.
    copia.version = 1;
    // Reparto antiguo.
    copia.datos.reparto = { gasto: 60, ahorro: 30, inversion: 10 };
    // Sin apariencia.
    delete copia.datos.apariencia;
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // El reparto se convierte en secciones.
    expect(leida.datos.reparto).toEqual(seccionesBasicas(60, 30, 10));
    // Apariencia automática.
    expect(leida.datos.apariencia).toBe('sistema');
  });
});

// Pruebas de valores por defecto.
describe('leerCopia corrige ajustes no válidos', () => {
  // Reparto y moneda desconocidos se sustituyen por los de por defecto.
  it('usa el reparto y la moneda por defecto si no son válidos', () => {
    // Copia con datos raros.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date()));
    // Reparto que no suma 100.
    copia.datos.reparto = { gasto: 90, ahorro: 90, inversion: 90 };
    // Moneda inventada.
    copia.datos.moneda = 'XYZ';
    // Leemos la copia.
    const leida = leerCopiaSinCifrar(JSON.stringify(copia));
    // Reparto por defecto.
    expect(leida.datos.reparto).toEqual(DATOS_INICIALES.reparto);
    // Euros.
    expect(leida.datos.moneda).toBe('EUR');
  });
});

// Pruebas del nombre del archivo.
describe('nombreArchivoCopia', () => {
  // Incluye la fecha con dos cifras.
  it('incluye la fecha en el nombre', () => {
    expect(nombreArchivoCopia(new Date(2026, 0, 5, 12))).toBe('auren-finance-copia-2026-01-05.json');
  });
});

// Inversiones de las carteras (formato 5).
describe('inversiones en la copia', () => {
  // Inversión inventada.
  const buena = { id: 'p1', cuentaId: DATOS.cuentas[0].id, nombre: 'Fondo inventado', tipo: 'fondo' as const, isin: 'US0378331005', participaciones: 2.5, estimadas: true, valorReferencia: 100, fechaReferencia: '2027-01-01', precioCompra: 30 };

  it('van y vuelven tal cual', () => {
    // Copia con una inversión.
    const texto = crearTextoCopia({ ...DATOS, posiciones: [buena] }, new Date(2027, 0, 5));
    // Vuelve igual.
    expect(leerCopiaSinCifrar(texto).datos.posiciones).toEqual([buena]);
  });

  it('el nombre del informe va y vuelve, recortado si es enorme y fuera si no es un texto', () => {
    // Con su nombre del informe, uno larguísimo y uno raro.
    const copia = crearTextoCopia({ ...DATOS, posiciones: [{ ...buena, nombreInforme: 'Fondo del informe' }] }, new Date(2027, 0, 5));
    // Ida y vuelta.
    expect(leerCopiaSinCifrar(copia).datos.posiciones[0].nombreInforme).toBe('Fondo del informe');
    // Manipulada.
    const trucada = JSON.parse(copia);
    // Un texto enorme y un número.
    trucada.datos.posiciones = [{ ...buena, nombreInforme: 'x'.repeat(5000) }, { ...buena, id: 'p2', nombreInforme: 7 }];
    // Recortado el primero, sin campo el segundo.
    expect(leerCopiaSinCifrar(JSON.stringify(trucada)).datos.posiciones.map((p) => p.nombreInforme?.length)).toEqual([120, undefined]);
  });

  it('limpia las trucadas y descarta las de cuentas que no existen', () => {
    // Copia manipulada.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date(2027, 0, 5)));
    // Una con campos raros, una huérfana y una sin valor.
    copia.datos.posiciones = [
      { ...buena, tipo: 'raro', isin: 'NO', simbolo: '<x>', participaciones: -3, estimadas: 'sí', precioCompra: 'x', otro: 1 }, // Trucada.
      { ...buena, id: 'p2', cuentaId: 'no-existe' }, // Huérfana.
      { ...buena, id: 'p3', valorReferencia: 'mucho' }, // Sin valor.
    ];
    // Solo queda la primera, limpia.
    expect(leerCopiaSinCifrar(JSON.stringify(copia)).datos.posiciones).toEqual([{ id: 'p1', cuentaId: buena.cuentaId, nombre: 'Fondo inventado', tipo: 'otro', participaciones: null, valorReferencia: 100, fechaReferencia: '2027-01-01' }]);
  });

  it('las copias antiguas sin inversiones se siguen leyendo', () => {
    // Copia como la de antes.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date(2027, 0, 5)));
    // Formato 4, sin el campo.
    copia.version = 4;
    // Fuera.
    delete copia.datos.posiciones;
    // Sin inversiones.
    expect(leerCopiaSinCifrar(JSON.stringify(copia)).datos.posiciones).toEqual([]);
  });
});

// Transferencias entre cuentas (formato 6).
describe('copias de la 2.2', () => {
  // Dos cuentas.
  const cuentas = [DATOS.cuentas[0], { ...DATOS.cuentas[0], id: 'c2', nombre: 'Ahorro' }];
  // Transferencia buena.
  const buena = { id: 't1', importe: 25.5, fecha: '2027-01-02', desdeId: 'c1', hastaId: 'c2', nota: 'Hucha' };

  it('van en la copia y se recuperan igual, también con un lado vacío', () => {
    // La de una cuenta borrada conserva el otro lado.
    const transferencias = [buena, { ...buena, id: 't2', desdeId: null }];
    // Copia.
    const texto = crearTextoCopia({ ...DATOS, cuentas, transferencias }, new Date(2027, 0, 5));
    // Formato 6.
    expect(JSON.parse(texto).version).toBe(6);
    // Iguales.
    expect(leerCopiaSinCifrar(texto).datos.transferencias).toEqual(transferencias);
  });

  it('descarta las dañadas y limpia lo que sobra', () => {
    // Copia.
    const copia = JSON.parse(crearTextoCopia({ ...DATOS, cuentas }, new Date(2027, 0, 5)));
    // Una buena con cosas raras y varias que no valen.
    copia.datos.transferencias = [
      { ...buena, nota: 7, sobra: 'x' }, // Se limpia.
      { ...buena, id: 't2', importe: 0 }, // Sin importe.
      { ...buena, id: 't3', importe: '5' }, // Importe de texto.
      { ...buena, id: 't4', fecha: 'ayer' }, // Fecha mala.
      { ...buena, id: 't5', hastaId: 'c1' }, // A la misma cuenta.
      { ...buena, id: 't6', desdeId: 'no', hastaId: 'tampoco' }, // Sin ninguna cuenta.
      { ...buena, id: 't7', hastaId: 'no', nota: 'y'.repeat(5000) }, // Un lado que no está.
    ];
    // Quedan la primera y la última.
    expect(leerCopiaSinCifrar(JSON.stringify(copia)).datos.transferencias).toEqual([{ ...buena, nota: '' }, { ...buena, id: 't7', hastaId: null, nota: 'y'.repeat(500) }]);
  });

  it('las copias antiguas no traen ninguna', () => {
    // Copia como la de la 2.1.
    const copia = JSON.parse(crearTextoCopia(DATOS, new Date(2027, 0, 5)));
    // Formato 5, sin el campo.
    copia.version = 5;
    // Fuera.
    delete copia.datos.transferencias;
    // Lista vacía.
    expect(leerCopiaSinCifrar(JSON.stringify(copia)).datos.transferencias).toEqual([]);
  });
});

// =============================================================================
// PRUEBAS · SIMULACIÓN DE TRES DISPOSITIVOS
// -----------------------------------------------------------------------------
// Tres dispositivos hacen miles de cosas al azar (con semilla, para poder
// repetirlo) contra un servidor en memoria: editan, sincronizan, pierden la
// conexión antes o después de que el servidor acepte y sufren apagones. Al
// final todos sincronizan y se comprueba que no se ha perdido nada sin avisar.
// Para repetir una semilla: SEMILLA=123 npx jest simulacion
// =============================================================================

// Efecto de un movimiento en el saldo (el de la app).
import { aplicarMovimientoACuentas } from '@/features/cuentas/calculos';
// Transferencias: cómo cambian los saldos y qué pasa sin una cuenta.
import { aplicarTransferenciaACuentas, efectoEnCuenta, sinCuentas } from '@/features/transferencias/calculos';
import type { Transferencia } from '@/features/transferencias/tipos';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Reparto inicial.
import { seccionesBasicas } from '@/features/reparto/tipos';
// El motor.
import { crearMotor, type MotorSync } from './motor';
// Utilidades de registros.
import { aRegistros, canonico, claveDe } from './registros';
// Importes en céntimos y efecto de cada movimiento.
import { centimos, efectoDeMovimiento } from '@/features/cuentas/efectos';
// Servidor y cifrador en memoria.
import { cifradorClaro, ServidorEnMemoria } from './servidorEnMemoria';
// Tipos.
import { ErrorSinConexion, type Conflicto, type DatosSincronizables, type Dispositivo, type Registro, type Servidor } from './tipos';

// Datos vacíos de una app recién instalada.
const vacios = (): DatosSincronizables => ({ cuentas: [], movimientos: [], recurrentes: [], objetivos: [], posiciones: [], transferencias: [], categoriasPropias: [], presupuestos: [], suscripcionesIgnoradas: [], reparto: seccionesBasicas(70, 20, 10), baseReparto: 'ingresos', moneda: 'EUR', conflictos: [] });

// Generador de azar con semilla (mulberry32).
function azarDe(semilla: number): () => number {
  // Estado.
  let a = semilla >>> 0;
  // Siguiente número entre 0 y 1.
  return () => {
    // Avance.
    a = (a + 0x6d2b79f5) >>> 0;
    // Mezcla.
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    // Más mezcla.
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    // Resultado.
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Lo que se va anotando para las comprobaciones finales.
interface Libro {
  escritos: Set<string>; // Textos que han llegado al disco de alguien.
  superados: Set<string>; // Textos sustituidos o borrados por alguien que los conocía.
  enConflicto: Set<string>; // Textos que figuran en un conflicto.
  borradas: Set<string>; // Claves borradas (y guardadas) por alguien.
  recreadas: Set<string>; // Claves recuperadas a propósito.
  saldosTocados: Set<string>; // Cuentas cuyo saldo se escribió a mano.
  saldoInicial: Map<string, number>; // Saldo con el que se creó cada cuenta (céntimos).
  conflictos: number; // Conflictos vistos.
  cuentaDe: Map<string, string>; // Cuenta de cada texto de una inversión.
  cuentasDe: Map<string, string[]>; // Las dos cuentas de cada texto de una transferencia.
}

// Campo de texto que se sigue en cada tipo.
const TEXTO: Record<string, 'nombre' | 'nota'> = { cuenta: 'nombre', movimiento: 'nota', recurrente: 'nombre', objetivo: 'nombre', posicion: 'nombre', transferencia: 'nota', categoria: 'nombre' };

// Error de apagón.
class Apagon extends Error {}

// Un dispositivo simulado con memoria y disco separados.
class Aparato {
  memoria = vacios(); // Datos en memoria.
  disco = JSON.stringify(vacios()); // Datos guardados.
  estadoDisco: string | null = null; // Estado del motor guardado.
  sinRed = false; // Sin conexión.
  corte: null | 'antes' | 'despues' = null; // Corte en la siguiente subida.
  muerto = false; // Apagado.
  falta = 0; // Guardados que faltan para el apagón (0 = sin apagón).
  porAnotar: (() => void)[] = []; // Hechos que solo cuentan si se guardan.
  entreGuardados = false; // El motor ha escrito los datos y aún no ha guardado su estado.
  motor!: MotorSync; // Motor actual.
  dispositivo: Dispositivo; // Interfaz para el motor.

  // Crea el aparato.
  constructor(public nombre: string, private sim: Simulacion) {
    // Interfaz del dispositivo.
    this.dispositivo = {
      nombre, // Nombre.
      leerDatos: () => JSON.parse(JSON.stringify(this.memoria)) as DatosSincronizables, // Copia.
      // Escritura del motor.
      escribirDatos: (d) => {
        // Empieza el tramo entre los dos guardados.
        this.entreGuardados = true;
        // En memoria.
        this.memoria = JSON.parse(JSON.stringify(d)) as DatosSincronizables;
      },
      // Guardado de los datos.
      guardarDatosYa: async () => {
        // El usuario puede tocar algo mientras se guarda.
        this.sim.interrumpir(this);
        // A disco.
        this.guardar(() => this.volcar());
      },
      leerEstado: async () => (this.estadoDisco ? JSON.parse(this.estadoDisco) : null), // Estado guardado.
      // Guardado del estado.
      guardarEstado: async (e) => {
        // Texto en el momento de pedirlo.
        const texto = JSON.stringify(e);
        // Interrupción.
        this.sim.interrumpir(this);
        // A disco.
        this.guardar(() => (this.estadoDisco = texto));
        // Fin del tramo.
        this.entreGuardados = false;
      },
      ahora: () => new Date(this.sim.reloj++ * 1000), // Reloj.
      crearId: () => `id${this.sim.contador++}`, // Id.
    };
    // Motor.
    this.arrancar();
  }

  // Servidor visto desde este aparato (con sus fallos).
  private red(): Servidor {
    // Comprueba conexión antes de cada llamada.
    const probar = (): void => {
      // El usuario puede tocar algo mientras espera.
      this.sim.interrumpir(this);
      // Apagado.
      if (this.muerto) throw new Apagon();
      // Sin red.
      if (this.sinRed) throw new ErrorSinConexion();
    };
    // Servidor con fallos.
    return {
      bajar: async (cursor, limite) => (probar(), this.sim.servidor.bajar(cursor, limite)), // Bajar.
      ultimo: async () => (probar(), this.sim.servidor.ultimo()), // Último.
      // Subida con fallos.
      subir: async (cambios) => {
        // Conexión.
        probar();
        // Corte pedido.
        const corte = this.corte;
        // Solo una vez.
        this.corte = null;
        // Antes de llegar.
        if (corte === 'antes') throw new ErrorSinConexion();
        // Llega.
        const respuesta = await this.sim.servidor.subir(cambios);
        // Se pierde la respuesta.
        if (corte === 'despues') throw new ErrorSinConexion();
        // Cambios mientras vuelve.
        this.sim.interrumpir(this);
        // Respuesta.
        return respuesta;
      },
    };
  }

  // Crea el motor (al abrir la app).
  arrancar(): void {
    // Motor nuevo.
    this.motor = crearMotor({ servidor: this.red(), cifrador: cifradorClaro(), dispositivo: this.dispositivo, usuarioId: 'u', lote: this.sim.lote, pagina: this.sim.pagina });
  }

  // Un guardado, con posible apagón antes o después.
  private guardar(hacer: () => void): void {
    // Ya apagado.
    if (this.muerto) throw new Apagon();
    // ¿Toca apagón?
    if (this.falta > 0 && --this.falta === 0) {
      // A veces llega a escribirse.
      if (this.sim.azar() < 0.5) hacer();
      // Apagado.
      this.muerto = true;
      // Se corta.
      throw new Apagon();
    }
    // Guardado normal.
    hacer();
  }

  // Escribe los datos en disco y anota lo que ya es definitivo.
  private volcar(): void {
    // A disco.
    this.disco = JSON.stringify(this.memoria);
    // Hechos definitivos.
    for (const hecho of this.porAnotar) hecho();
    // Vacía.
    this.porAnotar = [];
    // Conflictos guardados.
    for (const c of this.memoria.conflictos) this.sim.anotarConflicto(c);
  }

  // Guardado espontáneo de la app tras una edición.
  autoguardar(): void {
    // La app guarda casi siempre enseguida.
    if (this.sim.azar() < 0.8) {
      // Protegido: puede tocar apagón.
      try {
        // Guardado.
        this.guardar(() => this.volcar());
      // Apagón justo al autoguardar.
      } catch {
        // Se verá al acabar el paso.
      }
    }
  }

  // Vuelve a encender el aparato desde lo guardado.
  reiniciar(): void {
    // Ya no hay tramo a medias.
    this.entreGuardados = false;
    // El motor viejo no escribe más.
    this.motor.detener();
    // Lo no guardado se pierde.
    this.memoria = JSON.parse(this.disco) as DatosSincronizables;
    // Y sus anotaciones.
    this.porAnotar = [];
    // Encendido.
    this.muerto = false;
    // Sin apagón pendiente.
    this.falta = 0;
    // Motor nuevo.
    this.arrancar();
  }
}

// Una simulación completa.
class Simulacion {
  azar: () => number; // Azar.
  servidor = new ServidorEnMemoria(); // Servidor.
  reloj = 1_800_000_000; // Segundos.
  contador = 0; // Ids y textos.
  aparatos: Aparato[]; // Los tres.
  libro: Libro = { escritos: new Set(), superados: new Set(), enConflicto: new Set(), borradas: new Set(), recreadas: new Set(), saldosTocados: new Set(), saldoInicial: new Map(), conflictos: 0, cuentaDe: new Map(), cuentasDe: new Map() }; // Anotaciones.
  private quieto = false; // En la fase final no hay interrupciones.
  lote: number; // Tamaño de las subidas (a veces pequeñísimo, para partirlas).
  pagina: number; // Tamaño de las páginas de bajada.

  // Prepara la simulación.
  constructor(semilla: number, private soloEditaUno = false) {
    // Azar.
    this.azar = azarDe(semilla);
    // Una de cada dos semillas parte subidas y bajadas en trozos diminutos.
    this.lote = semilla % 2 ? 200 : 2;
    // Páginas.
    this.pagina = semilla % 2 ? 500 : 3;
    // Aparatos.
    this.aparatos = ['iPhone', 'Portátil', 'Tableta'].map((n) => new Aparato(n, this));
  }

  // Entero al azar.
  n(maximo: number): number {
    // De 0 a maximo − 1.
    return Math.floor(this.azar() * maximo);
  }

  // Elemento al azar (o undefined).
  uno<T>(lista: T[]): T | undefined {
    // Posición al azar.
    return lista[this.n(lista.length)];
  }

  // Anota un conflicto y los textos que protege.
  anotarConflicto(c: Conflicto): void {
    // Uno más.
    this.libro.conflictos++;
    // Campo de texto.
    const campo = TEXTO[c.tipo];
    // Si protege el texto, apuntado.
    if (campo && (c.clase === 'borrado' || c.campos.includes(campo))) this.libro.enConflicto.add(String(c.descartada.datos[campo]));
  }

  // El usuario toca algo en mitad de una espera.
  interrumpir(a: Aparato): void {
    // LÍMITE CONOCIDO del diseño: si el usuario cambia algo entre que el motor escribe los datos y
    // guarda su base, y además hay un apagón en esos milisegundos, el diario puede equivocarse (algo
    // recién bajado y borrado al instante volvería). Es lo único que no se combina aquí.
    if (a.entreGuardados && a.falta > 0) return;
    // A veces.
    if (!this.quieto && !a.muerto && this.azar() < 0.04) this.editar(a);
  }

  // Texto nuevo de un registro, anotando qué sustituye.
  private texto(a: Aparato, anterior?: string): string {
    // Texto único.
    const nuevo = `v${this.contador++}`;
    // Cuenta solo si se guarda.
    a.porAnotar.push(() => {
      // Escrito.
      this.libro.escritos.add(nuevo);
      // Sustituye al anterior.
      if (anterior) this.libro.superados.add(anterior);
    });
    // Devolvemos.
    return nuevo;
  }

  // Texto de una transferencia: además se anotan sus dos cuentas.
  private textoTransferencia(a: Aparato, lados: (string | null)[], anterior?: string): string {
    // Texto nuevo.
    const nuevo = this.texto(a, anterior);
    // Sus cuentas.
    this.libro.cuentasDe.set(nuevo, lados.filter((id): id is string => id !== null));
    // Devolvemos.
    return nuevo;
  }

  // Texto de una inversión: además se anota de qué cuenta es.
  private textoInversion(a: Aparato, cuentaId: string, anterior?: string): string {
    // Texto nuevo.
    const nuevo = this.texto(a, anterior);
    // Su cuenta.
    this.libro.cuentaDe.set(nuevo, cuentaId);
    // Devolvemos.
    return nuevo;
  }

  // Anota un borrado.
  private borrado(a: Aparato, clave: string, texto?: string): void {
    // Cuenta solo si se guarda.
    a.porAnotar.push(() => {
      // Borrada.
      this.libro.borradas.add(clave);
      // Se borró conociendo ese texto.
      if (texto) this.libro.superados.add(texto);
    });
  }

  // Apunta o borra un movimiento como lo hace la app.
  private movimiento(a: Aparato, nuevo: Movimiento | null, anterior?: Movimiento): void {
    // Datos.
    const d = a.memoria;
    // Deshacemos el anterior.
    if (anterior) d.cuentas = aplicarMovimientoACuentas(d.cuentas, anterior, -1);
    // Aplicamos el nuevo.
    if (nuevo) d.cuentas = aplicarMovimientoACuentas(d.cuentas, nuevo, 1);
    // Lista.
    if (!nuevo) d.movimientos = d.movimientos.filter((m) => m.id !== anterior?.id);
    // Sustitución.
    else if (anterior) d.movimientos = d.movimientos.map((m) => (m.id === anterior.id ? nuevo : m));
    // Alta.
    else d.movimientos = [...d.movimientos, nuevo];
  }

  // Apunta, edita o borra una transferencia como lo hace la app.
  private transferencia(a: Aparato, nueva: Transferencia | null, anterior?: Transferencia): void {
    // Datos.
    const d = a.memoria;
    // Deshacemos la anterior.
    if (anterior) d.cuentas = aplicarTransferenciaACuentas(d.cuentas, anterior, -1);
    // Aplicamos la nueva.
    if (nueva) d.cuentas = aplicarTransferenciaACuentas(d.cuentas, nueva, 1);
    // Lista.
    if (!nueva) d.transferencias = d.transferencias.filter((x) => x.id !== anterior?.id);
    // Sustitución.
    else if (anterior) d.transferencias = d.transferencias.map((x) => (x.id === anterior.id ? nueva : x));
    // Alta.
    else d.transferencias = [...d.transferencias, nueva];
  }

  // Una acción del usuario al azar.
  editar(a: Aparato): void {
    // Solo uno edita en algunas pruebas.
    if (this.soloEditaUno && a !== this.aparatos[0]) return;
    // Datos.
    const d = a.memoria;
    // Elementos al azar.
    const cuenta = this.uno(d.cuentas);
    // Movimiento.
    const mov = this.uno(d.movimientos);
    // Fijo.
    const fijo = this.uno(d.recurrentes);
    // Objetivo.
    const obj = this.uno(d.objetivos);
    // Categoría.
    const cat = this.uno(d.categoriasPropias);
    // Inversión.
    const inv = this.uno(d.posiciones);
    // Transferencia.
    const paso = this.uno(d.transferencias);
    // Otra cuenta distinta de la primera.
    const otra = this.uno(d.cuentas.filter((c) => c.id !== cuenta?.id));
    // Acción.
    switch (this.n(26)) {
      // Alta de cuenta.
      case 0: {
        // Cuenta nueva.
        const id = `c${this.contador++}`;
        // Saldo.
        const saldo = this.n(100000) / 100;
        // Anotado.
        this.libro.saldoInicial.set(id, centimos(saldo));
        // Alta.
        d.cuentas = [...d.cuentas, { id, nombre: this.texto(a), banco: '', tipo: 'corriente', saldo, color: '#000' }];
        // Fin del alta.
        break;
      }
      // Cambio de nombre.
      case 1:
        // Renombrar cuenta.
        if (cuenta) d.cuentas = d.cuentas.map((c) => (c.id === cuenta.id ? { ...c, nombre: this.texto(a, c.nombre) } : c));
        // Fin del cambio.
        break;
      // Saldo escrito a mano.
      case 2:
        // Saldo a mano (poco frecuente).
        if (cuenta && this.azar() < 0.3) {
          // Ya no vale el saldo de creación.
          this.libro.saldosTocados.add(cuenta.id);
          // Nuevo saldo.
          d.cuentas = d.cuentas.map((c) => (c.id === cuenta.id ? { ...c, saldo: this.n(100000) / 100 } : c));
        }
        // Fin del saldo.
        break;
      // Borrado de cuenta.
      case 3:
        // Borrar cuenta (con sus efectos, como la app).
        if (cuenta && this.azar() < 0.4) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'cuenta', id: cuenta.id }), cuenta.nombre);
          // Fuera.
          d.cuentas = d.cuentas.filter((c) => c.id !== cuenta.id);
          // Desvincular.
          d.movimientos = d.movimientos.map((m) => (m.cuentaId === cuenta.id ? { ...m, cuentaId: null } : m));
          // Fijos.
          d.recurrentes = d.recurrentes.map((r) => (r.cuentaId === cuenta.id ? { ...r, cuentaId: null } : r));
          // Objetivos.
          d.objetivos = d.objetivos.map((o) => (o.cuentaId === cuenta.id ? { ...o, cuentaId: null } : o));
          // Sus inversiones desaparecen con ella.
          for (const p of d.posiciones.filter((p) => p.cuentaId === cuenta.id)) this.borrado(a, claveDe({ tipo: 'posicion', id: p.id }), p.nombre);
          // Fuera.
          d.posiciones = d.posiciones.filter((p) => p.cuentaId !== cuenta.id);
          // Sus transferencias pierden ese lado; las que se quedan sin ninguno desaparecen.
          const quedan = sinCuentas(d.transferencias, (id) => id !== cuenta.id);
          // Anotadas las que desaparecen.
          for (const x of d.transferencias) if (!quedan.some((y) => y.id === x.id)) this.borrado(a, claveDe({ tipo: 'transferencia', id: x.id }), x.nota);
          // Fuera.
          d.transferencias = quedan;
        }
        // Fin del borrado.
        break;
      // Dos casos para que apuntar sea frecuente.
      case 4:
      // Segundo de los dos.
      case 5:
        // Movimiento nuevo.
        this.movimiento(a, { id: `m${this.contador++}`, tipo: this.azar() < 0.5 ? 'gasto' : 'ingreso', importe: (1 + this.n(5000)) / 100, fecha: '2026-12-10', categoriaId: cat?.id ?? 'ocio', cuentaId: cuenta?.id ?? null, nota: this.texto(a), recurrenteId: null });
        // Fin del alta.
        break;
      // Edición de movimiento.
      case 6:
        // Editar movimiento.
        if (mov) this.movimiento(a, { ...mov, importe: (1 + this.n(5000)) / 100, nota: this.texto(a, mov.nota), cuentaId: cuenta?.id ?? mov.cuentaId }, mov);
        // Fin de la edición.
        break;
      // Borrado de movimiento.
      case 7:
        // Borrar movimiento.
        if (mov) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'movimiento', id: mov.id }), mov.nota);
          // Fuera.
          this.movimiento(a, null, mov);
        }
        // Fin del borrado.
        break;
      // Ingresos y gastos fijos.
      case 8:
        // Fijo nuevo o editado.
        if (fijo && this.azar() < 0.6) d.recurrentes = d.recurrentes.map((r) => (r.id === fijo.id ? { ...r, nombre: this.texto(a, r.nombre), importe: (1 + this.n(900)) / 10 } : r));
        // Alta.
        else d.recurrentes = [...d.recurrentes, { id: `r${this.contador++}`, tipo: 'gasto', nombre: this.texto(a), importe: 10, categoriaId: 'ocio', cuentaId: cuenta?.id ?? null, diaDelMes: 5 }];
        // Fin de los fijos.
        break;
      // Cobro o pago de un fijo.
      case 9:
        // Marcar o desmarcar un fijo como pagado (id fijo).
        if (fijo) {
          // Id compartido.
          const id = `fijo-${fijo.id}-2026-12`;
          // El que haya.
          const hay = d.movimientos.find((m) => m.id === id);
          // Desmarcar.
          if (hay) {
            // Anotado.
            this.borrado(a, claveDe({ tipo: 'movimiento', id }), hay.nota);
            // Fuera.
            this.movimiento(a, null, hay);
          // No estaba: se marca.
          } else {
            // Recreación a propósito.
            a.porAnotar.push(() => this.libro.recreadas.add(claveDe({ tipo: 'movimiento', id })));
            // Alta.
            this.movimiento(a, { id, tipo: 'gasto', importe: fijo.importe, fecha: '2026-12-05', categoriaId: fijo.categoriaId, cuentaId: fijo.cuentaId, nota: this.texto(a), recurrenteId: fijo.id });
          }
        }
        // Fin del marcado.
        break;
      // Borrado de fijo.
      case 10:
        // Borrar fijo.
        if (fijo && this.azar() < 0.5) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'recurrente', id: fijo.id }), fijo.nombre);
          // Fuera.
          d.recurrentes = d.recurrentes.filter((r) => r.id !== fijo.id);
          // Desvincular.
          d.movimientos = d.movimientos.map((m) => (m.recurrenteId === fijo.id ? { ...m, recurrenteId: null } : m));
        }
        // Fin del borrado.
        break;
      // Objetivos.
      case 11:
        // Objetivo nuevo, renombrado o con dinero apartado.
        if (!obj || this.azar() < 0.2) d.objetivos = [...d.objetivos, { id: `o${this.contador++}`, nombre: this.texto(a), icono: 'star', color: '#000', meta: 1000, fecha: null, cuentaId: cuenta?.id ?? null, ahorrado: 0, hito: 0, creado: '2026-12-01' }];
        // Apartar o renombrar.
        else d.objetivos = d.objetivos.map((o) => (o.id !== obj.id ? o : this.azar() < 0.5 ? { ...o, ahorrado: o.ahorrado + this.n(50) } : { ...o, nombre: this.texto(a, o.nombre), hito: Math.max(o.hito, 25) }));
        // Fin de los objetivos.
        break;
      // Borrado de objetivo.
      case 12:
        // Borrar objetivo.
        if (obj) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'objetivo', id: obj.id }), obj.nombre);
          // Fuera.
          d.objetivos = d.objetivos.filter((o) => o.id !== obj.id);
        }
        // Fin del borrado.
        break;
      // Categorías.
      case 13:
        // Categoría nueva o renombrada.
        if (cat && this.azar() < 0.5) d.categoriasPropias = d.categoriasPropias.map((c) => (c.id === cat.id ? { ...c, nombre: this.texto(a, c.nombre) } : c));
        // Alta.
        else d.categoriasPropias = [...d.categoriasPropias, { id: `propia-${this.contador++}`, nombre: this.texto(a), icono: 'star', color: '#000', tipo: 'gasto', propia: true }];
        // Fin de las categorías.
        break;
      // Borrado de categoría.
      case 14:
        // Borrar categoría (como la app).
        if (cat && this.azar() < 0.5) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'categoria', id: cat.id }), cat.nombre);
          // Fuera.
          d.categoriasPropias = d.categoriasPropias.filter((c) => c.id !== cat.id);
          // Movimientos a "Otros".
          d.movimientos = d.movimientos.map((m) => (m.categoriaId === cat.id ? { ...m, categoriaId: 'otros-gastos' } : m));
          // Sin límite.
          d.presupuestos = d.presupuestos.filter((p) => p.categoriaId !== cat.id);
        }
        // Fin del borrado.
        break;
      // Presupuestos.
      case 15: {
        // Poner o quitar un presupuesto.
        const categoriaId = this.azar() < 0.5 ? 'ocio' : 'salud';
        // Los demás.
        const resto = d.presupuestos.filter((p) => p.categoriaId !== categoriaId);
        // Con o sin límite.
        d.presupuestos = this.azar() < 0.7 ? [...resto, { categoriaId, limite: 1 + this.n(100) }] : resto;
        // Fin del presupuesto.
        break;
      }
      // Ajustes comunes.
      case 16:
        // Ajustes y descartadas.
        if (this.azar() < 0.4) d.moneda = this.azar() < 0.5 ? 'USD' : 'GBP';
        // Reparto.
        else if (this.azar() < 0.5) d.reparto = seccionesBasicas(50 + this.n(20), 20, 10);
        // Descartada.
        else d.suscripcionesIgnoradas = [...new Set([...d.suscripcionesIgnoradas, `s${this.n(8)}`])];
        // Fin de los ajustes.
        break;
      // Conflictos.
      case 17: {
        // Resolver un conflicto.
        const c = this.uno(d.conflictos);
        // Si hay.
        if (c) {
          // Elección.
          const eleccion = this.azar() < 0.5 ? 'aplicada' : 'descartada';
          // Campo de texto.
          const campo = TEXTO[c.tipo];
          // Si se recupera, es a propósito.
          if (eleccion === 'descartada') {
            // Clave afectada.
            const clave = claveDe({ tipo: c.tipo, id: c.registroId });
            // Texto que se sustituye.
            const actual = aRegistros(d, {}).get(clave)?.datos;
            // Anotado.
            a.porAnotar.push(() => {
              // Recreada.
              this.libro.recreadas.add(clave);
              // Lo sustituido era conocido.
              if (campo && actual && (c.clase === 'borrado' || c.campos.includes(campo))) this.libro.superados.add(String(actual[campo]));
            });
          }
          // El usuario lo ha visto: cuenta como avisado aunque aún no estuviera en disco.
          this.anotarConflicto(c);
          // Resolver.
          a.motor.resolverConflicto(c.id, eleccion);
        }
        // Fin de la resolución.
        break;
      }
      // Borrado en bloque.
      case 18:
        // Borrado masivo (raro).
        if (this.azar() < 0.25) {
          // Todos los movimientos.
          for (const m of d.movimientos) this.borrado(a, claveDe({ tipo: 'movimiento', id: m.id }), m.nota);
          // Fuera (deshaciendo saldos).
          for (const m of [...a.memoria.movimientos]) this.movimiento(a, null, m);
        }
        // Fin del bloque.
        break;
      // Inversión nueva o renombrada.
      case 20:
        // Editar una.
        if (inv && this.azar() < 0.5) d.posiciones = d.posiciones.map((p) => (p.id === inv.id ? { ...p, nombre: this.textoInversion(a, p.cuentaId, p.nombre), valorReferencia: this.n(500), fechaReferencia: `2026-12-1${this.n(9)}` } : p));
        // Alta (necesita una cuenta).
        else if (cuenta) d.posiciones = [...d.posiciones, { id: `p${this.contador++}`, cuentaId: cuenta.id, nombre: this.textoInversion(a, cuenta.id), tipo: 'fondo', participaciones: null, valorReferencia: 100, fechaReferencia: '2026-12-10' }];
        // Fin de las inversiones.
        break;
      // Participaciones calculadas al llegar el precio (cada aparato las suyas).
      case 21:
        // Solo las que aún no se saben.
        if (inv && inv.participaciones === null) d.posiciones = d.posiciones.map((p) => (p.id === inv.id ? { ...p, participaciones: 1 + this.n(9), estimadas: true } : p));
        // Fin del cálculo.
        break;
      // Borrado de inversión.
      case 22:
        // Borrar una.
        if (inv) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'posicion', id: inv.id }), inv.nombre);
          // Fuera.
          d.posiciones = d.posiciones.filter((p) => p.id !== inv.id);
        }
        // Fin del borrado.
        break;
      // Transferencia nueva.
      case 23:
        // Entre dos cuentas distintas.
        if (cuenta && otra) this.transferencia(a, { id: `t${this.contador++}`, importe: (1 + this.n(5000)) / 100, fecha: '2026-12-10', desdeId: cuenta.id, hastaId: otra.id, nota: this.textoTransferencia(a, [cuenta.id, otra.id]) });
        // Fin del alta.
        break;
      // Edición de transferencia: importe, nota, cuentas o intercambio.
      case 24:
        // Editar una.
        if (paso) {
          // ¿Se intercambian, se cambia el destino o se quedan?
          const suerte = this.azar();
          // Cuentas nuevas.
          const lados = suerte < 0.2 ? { desdeId: paso.hastaId, hastaId: paso.desdeId } : suerte < 0.5 && cuenta && cuenta.id !== paso.desdeId ? { hastaId: cuenta.id } : {};
          // Con las cuentas cambiadas.
          const cambiada = { ...paso, ...lados, importe: (1 + this.n(5000)) / 100 };
          // Cambio.
          this.transferencia(a, { ...cambiada, nota: this.textoTransferencia(a, [cambiada.desdeId, cambiada.hastaId], paso.nota) }, paso);
        }
        // Fin de la edición.
        break;
      // Borrado de transferencia.
      case 25:
        // Borrar una.
        if (paso) {
          // Anotado.
          this.borrado(a, claveDe({ tipo: 'transferencia', id: paso.id }), paso.nota);
          // Fuera.
          this.transferencia(a, null, paso);
        }
        // Fin del borrado.
        break;
      // El resto de números no hace nada.
      default:
        // Fin.
        break;
    }
    // La app guarda.
    a.autoguardar();
  }

  // Sincroniza y responde al freno de borrado.
  async sincronizar(a: Aparato): Promise<void> {
    // Ciclo.
    await a.motor.sincronizar();
    // ¿Pregunta por un borrado masivo?
    if (a.muerto || a.motor.estado().fase !== 'confirmar-borrado') return;
    // A veces recupera.
    if (this.azar() < 0.4) {
      // Todo lo que no está se recupera a propósito.
      const presentes = aRegistros(a.memoria, {});
      // Anotado.
      for (const clave of this.libro.borradas) if (!presentes.has(clave)) this.libro.recreadas.add(clave);
      // Recuperar.
      await a.motor.recuperarDeLaNube();
    // No ha preguntado por recuperar: confirma.
    } else {
      // Confirmar.
      a.motor.confirmarBorrado();
      // Esperar al ciclo.
      await a.motor.sincronizar();
    }
  }

  // Un paso de la simulación.
  async paso(): Promise<void> {
    // Aparato.
    const a = this.aparatos[this.n(3)];
    // Qué pasa.
    const suerte = this.azar();
    // Editar.
    if (suerte < 0.55) this.editar(a);
    // Sincronizar.
    else if (suerte < 0.82) await this.sincronizar(a);
    // Perder o recuperar la red.
    else if (suerte < 0.88) a.sinRed = !a.sinRed;
    // Corte en la próxima subida.
    else if (suerte < 0.93) a.corte = this.azar() < 0.5 ? 'antes' : 'despues';
    // Apagón dentro de unos guardados.
    else if (suerte < 0.98) a.falta = 1 + this.n(6);
    // Apagón ya.
    else a.muerto = true;
    // Reinicios pendientes. Al abrirse, la app sincroniza enseguida (antes de que se toque nada);
    // ahí el motor termina lo que un apagón dejara a medias.
    for (const x of this.aparatos) if (x.muerto) {
      // Encendido.
      x.reiniciar();
      // Sin interrupciones durante el arranque.
      this.quieto = true;
      // Primer ciclo.
      await this.sincronizar(x);
      // Vuelta a la normalidad.
      this.quieto = false;
    }
  }

  // Deja todo quieto y sincronizado.
  async asentar(): Promise<void> {
    // Sin interrupciones.
    this.quieto = true;
    // Sin fallos.
    for (const a of this.aparatos) {
      // Red.
      a.sinRed = false;
      // Sin cortes.
      a.corte = null;
      // Sin apagones.
      a.falta = 0;
    }
    // Hasta que nada cambie.
    let antes = '';
    // Rondas.
    for (let ronda = 0; ronda < 15; ronda++) {
      // Todos sincronizan.
      for (const a of this.aparatos) await this.sincronizar(a);
      // Foto.
      const ahora = canonico([this.servidor.seq, this.aparatos.map((a) => a.memoria)]);
      // Quieto.
      if (ahora === antes) return;
      // Seguimos.
      antes = ahora;
    }
    // No se estabiliza.
    throw new Error('no se estabiliza');
  }

  // Comprobaciones finales.
  async comprobar(): Promise<void> {
    // Todos sincronizados.
    expect(this.aparatos.map((a) => a.motor.estado().fase)).toEqual(['sincronizado', 'sincronizado', 'sincronizado']);
    // Datos idénticos.
    const [uno, dos, tres] = this.aparatos.map((a) => canonico(a.memoria));
    // Segundo.
    expect(dos).toBe(uno);
    // Tercero.
    expect(tres).toBe(uno);
    // Datos finales.
    const d = this.aparatos[0].memoria;
    // Lo que hay en el servidor.
    const enServidor = new Map<string, Registro>();
    // Desciframos todo.
    for (const fila of await this.servidor.bajar(0, 1e9)) {
      // Registro.
      const r = await cifradorClaro().descifrar(fila);
      // Guardado.
      enServidor.set(claveDe(r), r);
    }
    // Saldo = saldo inicial + efectos.
    for (const c of d.cuentas) {
      // Efectos.
      const suma = d.movimientos.filter((m) => m.cuentaId === c.id).reduce((s, m) => s + efectoDeMovimiento(m), 0);
      // Más lo que entra y sale por transferencias.
      const pasos = d.transferencias.reduce((s, x) => s + efectoEnCuenta(x, c.id), 0);
      // Saldo inicial del servidor.
      const inicial = centimos(enServidor.get(`cuenta:${c.id}`)?.datos?.saldoInicial as number);
      // Cuadra.
      expect(centimos(c.saldo)).toBe(inicial + suma + pasos);
      // Y si nadie escribió el saldo, el inicial es el de creación.
      if (!this.libro.saldosTocados.has(c.id)) expect(inicial).toBe(this.libro.saldoInicial.get(c.id));
    }
    // Nada borrado reaparece.
    const presentes = aRegistros(d, {});
    // Claves.
    expect([...this.libro.borradas].filter((k) => !this.libro.recreadas.has(k) && presentes.has(k))).toEqual([]);
    // Todo texto desaparecido está justificado.
    const vivos = new Set([...presentes.values()].map((r) => (TEXTO[r.tipo] ? String(r.datos?.[TEXTO[r.tipo]]) : '')));
    // LÍMITE CONOCIDO del diseño: una inversión cuya cuenta se ha borrado se quita sin aviso (también la creada
    // en otro aparato que aún no lo sabía).
    const sinCuenta = (v: string): boolean => this.libro.borradas.has(`cuenta:${this.libro.cuentaDe.get(v)}`);
    // LÍMITE CONOCIDO: una transferencia cuyas dos cuentas se han borrado desaparece sin aviso.
    const sinNinguna = (v: string): boolean => this.libro.cuentasDe.get(v)?.every((id) => this.libro.borradas.has(`cuenta:${id}`)) ?? false;
    // Sin justificar.
    expect([...this.libro.escritos].filter((v) => !vivos.has(v) && !this.libro.superados.has(v) && !this.libro.enConflicto.has(v) && !sinCuenta(v) && !sinNinguna(v))).toEqual([]);
  }
}

// Ejecuta una semilla y dice cuál falla.
async function ejecutar(semilla: number, pasos: number, soloEditaUno: boolean): Promise<Simulacion> {
  // Simulación.
  const sim = new Simulacion(semilla, soloEditaUno);
  // Protegido para añadir la semilla al error.
  try {
    // Pasos.
    for (let i = 0; i < pasos; i++) await sim.paso();
    // Asentar.
    await sim.asentar();
    // Comprobar.
    await sim.comprobar();
    // Sin conflictos falsos.
    if (soloEditaUno) expect(sim.libro.conflictos).toBe(0);
  // Fallo de la semilla.
  } catch (error) {
    // Con la semilla.
    throw new Error(`semilla ${semilla} (${soloEditaUno ? 'un editor' : 'tres editores'}): ${(error as Error).message}`);
  }
  // Devolvemos.
  return sim;
}

// Semilla concreta si se pide.
const fija = process.env.SEMILLA ? Number(process.env.SEMILLA) : null;
// Semillas a probar.
const semillas = (cuantas: number): number[] => (fija !== null ? [fija] : Array.from({ length: cuantas }, (_, i) => i + 1));

// Las dos pruebas largas.
describe('simulación de tres dispositivos', () => {
  // Con los tres editando.
  test('editando los tres: convergen y no se pierde nada sin avisar', async () => {
    // 200 semillas de 150 pasos.
    for (const semilla of semillas(200)) await ejecutar(semilla, 150, false);
  // Margen de un minuto.
  }, 60_000);

  // Con un solo editor.
  test('editando uno solo: ningún conflicto falso', async () => {
    // 100 semillas de 150 pasos.
    for (const semilla of semillas(100)) await ejecutar(semilla, 150, true);
  // Margen de un minuto.
  }, 60_000);
});

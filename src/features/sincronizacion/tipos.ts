// =============================================================================
// TIPOS DE LA SINCRONIZACIÓN
// -----------------------------------------------------------------------------
// El vocabulario común de todas las piezas: qué es un registro, qué es un
// conflicto, qué guarda el motor y qué necesita del exterior (el servidor y el
// dispositivo). El diseño completo está en docs/sincronizacion.md.
// =============================================================================

// Tipos de registro que se sincronizan (cada uno se fusiona por separado).
export type TipoRegistro =
  | 'cuenta' // Una cuenta bancaria o efectivo (sin su saldo, con su saldo inicial).
  | 'movimiento' // Un gasto o ingreso apuntado.
  | 'recurrente' // Un ingreso mensual o gasto fijo.
  | 'objetivo' // Un objetivo de ahorro.
  | 'posicion' // Una inversión de la cartera de una cuenta.
  | 'transferencia' // Dinero que pasa de una cuenta a otra.
  | 'categoria' // Una categoría creada por el usuario.
  | 'presupuesto' // El límite al mes de una categoría.
  | 'ignorada' // Una suscripción detectada que se ha descartado.
  | 'ajuste' // Un ajuste común a todos los dispositivos (reparto o moneda).
  | 'conflicto'; // Un cambio doble pendiente de que el usuario elija.

// Contenido de un registro: un objeto JSON normal.
export type Datos = Record<string, unknown>;

// Un registro sin cifrar, tal como lo maneja la app.
export interface Registro {
  tipo: TipoRegistro; // De qué tipo es.
  id: string; // Identificador dentro de su tipo.
  orden: number; // Posición en las listas (se fija la primera vez y no cambia).
  dispositivo: string; // Nombre del dispositivo que lo cambió por última vez (por ejemplo, "iPhone").
  datos: Datos | null; // Contenido; null si está borrado.
}

// Clave única de un registro: tipo + ':' + id.
export type Clave = string;

// Lo último que este dispositivo sabe que hay en el servidor de un registro.
export interface RegistroBase extends Registro {
  version: number; // Versión del servidor.
}

// Cambio de este dispositivo que se está enviando (por si se corta la conexión a medias).
export interface RegistroEnCurso extends Registro {
  version: number; // Versión con la que se ha enviado.
}

// Estado del motor que se guarda (cifrado) en el dispositivo.
export interface EstadoMotor {
  usuarioId: string; // De quién son los datos de este dispositivo.
  cursor: number; // Último cambio del servidor ya aplicado.
  base: Record<Clave, RegistroBase>; // Lo último conocido del servidor (también lo borrado).
  enCurso: Record<Clave, RegistroEnCurso>; // Lo enviado sin confirmar.
  ultimaSync: string | null; // Cuándo se completó la última sincronización (fecha ISO).
  tipos?: TipoRegistro[]; // Qué tipos entendía la versión que lo guardó (sin apuntar: los de la 2.0).
  recienEntendidos?: TipoRegistro[]; // Tipos que se están volviendo a bajar tras actualizar.
}

// Un conflicto: dos dispositivos cambiaron lo mismo y una de las dos versiones se quedó fuera.
export interface Conflicto {
  id: string; // Identificador (uuid).
  clase: 'edicion' | 'borrado'; // Los dos lo editaron, o uno lo borró y el otro lo editó.
  tipo: TipoRegistro; // Tipo del registro afectado.
  registroId: string; // Identificador del registro afectado.
  campos: string[]; // Campos que chocan (vacío si es un borrado).
  aplicada: { dispositivo: string; datos: Datos | null }; // Lo que ha quedado puesto (null = borrado).
  descartada: { dispositivo: string; datos: Datos }; // Lo que se quedó fuera y se puede recuperar.
  fecha: string; // Cuándo se detectó (fecha ISO).
}

// -----------------------------------------------------------------------------
// Lo que viaja al servidor: nada legible
// -----------------------------------------------------------------------------
// Un registro cifrado, tal como lo guarda el servidor.
export interface FilaServidor {
  id: string; // Identificador opaco (32 cifras hexadecimales).
  version: number; // Versión.
  seq: number; // Número de cambio (crece con cada subida del usuario).
  cifrado: string; // Contenido cifrado (texto).
}

// Un cambio que se envía.
export interface CambioServidor {
  id: string; // Identificador opaco.
  version: number; // Versión nueva (la conocida + 1).
  cifrado: string; // Contenido cifrado.
}

// Respuesta a una subida.
export interface RespuestaSubida {
  aceptados: { id: string; version: number; seq: number }[]; // Cambios que han entrado.
  rechazados: string[]; // Cambios que no parten de la última versión (hay que bajar antes).
  ultimo: number; // Último número de cambio del usuario.
}

// Lo que el motor necesita del servidor. La versión real usa Supabase (servidor.ts);
// las pruebas usan un servidor en memoria con las mismas reglas.
export interface Servidor {
  // Cambios posteriores a "cursor", en orden, como mucho "limite".
  bajar(cursor: number, limite: number): Promise<FilaServidor[]>;
  // Último número de cambio del usuario (0 si aún no ha subido nada).
  ultimo(): Promise<number>;
  // Sube un lote de cambios.
  subir(cambios: CambioServidor[]): Promise<RespuestaSubida>;
}

// Cifrado de los registros de un usuario concreto.
export interface Cifrador {
  // Identificador opaco de una clave.
  idOpaco(clave: Clave): Promise<string>;
  // Cifra un registro para una versión concreta.
  cifrar(registro: Registro, idOpaco: string, version: number): Promise<string>;
  // Descifra y comprueba una fila (da error si no cuadra algo).
  descifrar(fila: FilaServidor): Promise<Registro>;
}

// Lo que el motor necesita del dispositivo.
export interface Dispositivo {
  nombre: string; // Nombre del dispositivo ("iPhone", "Windows · Chrome"...).
  leerDatos(): DatosSincronizables; // Datos actuales de la app (sin esperar).
  escribirDatos(datos: DatosSincronizables): void; // Sustituye los datos de la app (sin esperar).
  guardarDatosYa(): Promise<void>; // Espera a que los datos estén escritos en el almacenamiento.
  leerEstado(): Promise<EstadoMotor | null>; // Estado guardado del motor.
  guardarEstado(estado: EstadoMotor): Promise<void>; // Guarda el estado del motor.
  ahora(): Date; // Hora actual (las pruebas la fijan).
  crearId(): string; // Identificador nuevo (las pruebas lo fijan).
}

// Parte de los datos de la app que se sincroniza.
export type DatosSincronizables = Pick<
  import('@/datos/almacen').DatosGuardados,
  | 'cuentas'
  | 'movimientos'
  | 'recurrentes'
  | 'objetivos'
  | 'posiciones'
  | 'transferencias'
  | 'categoriasPropias'
  | 'presupuestos'
  | 'suscripcionesIgnoradas'
  | 'reparto'
  | 'baseReparto'
  | 'moneda'
> & { conflictos: Conflicto[] };

// -----------------------------------------------------------------------------
// Estado que ven las pantallas
// -----------------------------------------------------------------------------
// Motivos de error (cada uno tiene su explicación en pantalla).
export type MotivoError =
  | 'servidor' // El servidor ha respondido con un error.
  | 'sesion' // La sesión ha caducado: hay que volver a entrar.
  | 'nube-reiniciada' // El servidor tiene menos cambios que este dispositivo.
  | 'dato-ilegible' // Un registro no se puede descifrar o ha sido manipulado.
  | 'version-nueva' // Otro dispositivo usa una versión más nueva de la app.
  | 'almacenamiento' // No se ha podido guardar en el dispositivo.
  | 'sin-espacio'; // El usuario ha llegado a su tope de espacio en la nube.

// Situación de la sincronización.
export type FaseSync =
  | 'parado' // Sin sesión o con la app bloqueada.
  | 'sincronizado' // Todo subido y bajado.
  | 'sincronizando' // Trabajando ahora mismo.
  | 'pendiente' // Hay cambios sin subir.
  | 'sin-conexion' // No hay internet (los cambios se subirán al volver).
  | 'confirmar-borrado' // Borrado masivo: esperando a que el usuario confirme.
  | 'error'; // Algo ha fallado (ver el motivo).

// Lo que publica el motor cada vez que cambia algo.
export interface EstadoVisible {
  fase: FaseSync; // Situación.
  pendientes: number; // Cambios de este dispositivo sin subir.
  borrados: number; // Borrados en espera de confirmación.
  borradosPorTipo?: Partial<Record<TipoRegistro, number>>; // De qué tipo son los borrados en espera (para decirlo con palabras).
  motivo: MotivoError | null; // Motivo del error.
  ultimaSync: string | null; // Última sincronización completa (fecha ISO).
}

// Error del motor con su motivo.
export class ErrorSync extends Error {
  // Motivo, para elegir el texto en pantalla.
  motivo: MotivoError;
  // Crea el error.
  constructor(motivo: MotivoError, mensaje?: string) {
    // Mensaje técnico (para la consola).
    super(mensaje ?? motivo);
    // Motivo.
    this.motivo = motivo;
  }
}

// Error de red: no hay conexión (no es un fallo, se reintenta).
export class ErrorSinConexion extends Error {}

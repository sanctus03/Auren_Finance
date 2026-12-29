// =============================================================================
// FORMULARIO DE UNA POSICIÓN · REGLAS
// -----------------------------------------------------------------------------
// Convierte lo escrito al añadir o editar una inversión a mano en una Posicion
// lista para guardar, con sus errores:
//   - El nombre es obligatorio y el ISIN y el símbolo, si se escriben, tienen
//     que tener una forma posible.
//   - Con ISIN o símbolo (cotiza) hacen falta las participaciones.
//   - Salvo que ya hubiera un valor sin participaciones (importada que espera
//     precio): se guarda así y se calculan solas cuando llegue el precio.
//   - Sin ninguno (valor fijo) hace falta el valor actual.
//   - Si el usuario cambia las participaciones, dejan de ser «estimadas».
// =============================================================================

// Números: redondeo, moneda, leer importes y escribirlos.
import { numeroATexto, parsearImporte, redondear, type CodigoMoneda } from '@/compartido/formato';
// Traducción de los mensajes de error.
import { t } from '@/compartido/idioma/traducir';

// Cálculos de la cartera.
import { clavePrecio, esIsinValido, normalizarIsin, normalizarSimbolo, precioDe, redondearParticipaciones } from './calculos';
// Cómo es un símbolo que se puede consultar.
import { esSimbolo } from './precios/contrato';
// Tipos.
import type { Posicion, Precios, TipoPosicion } from './tipos';

// Lo que hay escrito en el formulario (los números, como texto).
export interface CamposPosicion {
  nombre: string; // Nombre.
  tipo: TipoPosicion; // Tipo elegido.
  isin: string; // ISIN (vacío = sin él).
  simbolo: string; // Símbolo de mercado (vacío = sin él).
  participaciones: string; // Participaciones.
  precioCompra: string; // Precio medio de compra (opcional).
  valor: string; // Valor actual (para lo que no cotiza).
}

// Error de cada campo (null = está bien).
export interface ErroresPosicion {
  nombre: string | null; // Nombre vacío.
  isin: string | null; // ISIN mal escrito.
  simbolo: string | null; // Símbolo con una forma imposible.
  participaciones: string | null; // Faltan o no son un número.
  precioCompra: string | null; // No es un número positivo.
  valor: string | null; // Falta o no es un importe.
}

// Lo que necesita preparar la posición además de lo escrito.
export interface ContextoPosicion {
  cuentaId: string; // Cuenta a la que pertenece.
  nuevoId: () => string; // Crea el id de una nueva.
  precios: Precios; // Precios conocidos.
  moneda: CodigoMoneda; // Moneda de la app.
}

// Entiende un número con muchos decimales ('12,3456', '1.234,5' o '0.5'). null si no lo es.
export function parsearCantidad(texto: string): number | null {
  // Sin espacios ni símbolos de moneda.
  let limpio = texto.replace(/[\s€$]/g, '');
  // Con coma: es la decimal y los puntos son de miles.
  if (limpio.includes(',')) limpio = limpio.replace(/\./g, '').replace(',', '.');
  // Sin coma y con varios puntos: son de miles (un solo punto es decimal).
  else if (limpio.split('.').length > 2) limpio = limpio.replace(/\./g, '');
  // Solo cifras, con decimales opcionales.
  return /^\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : null;
}

// Lo que se ve en el formulario al editar una posición (o vacío al crear una).
export function camposDePosicion(posicion?: Posicion): CamposPosicion {
  // Número a texto con coma decimal (vacío si no hay).
  const texto = (numero: number | null | undefined, decimales: number): string => (numero === null || numero === undefined ? '' : numeroATexto(numero, decimales));
  // Cada campo.
  return {
    nombre: posicion?.nombre ?? '', // Nombre.
    tipo: posicion?.tipo ?? 'fondo', // Tipo (fondo por defecto).
    isin: posicion?.isin ?? '', // ISIN.
    simbolo: posicion?.simbolo ?? '', // Símbolo.
    participaciones: texto(posicion?.participaciones, 8), // Participaciones.
    precioCompra: texto(posicion?.precioCompra, 8), // Precio de compra.
    valor: texto(posicion?.valorReferencia, 2), // Valor.
  };
}

// Prepara la posición. `existente` es la que se edita (undefined al crear) y `hoy` la fecha (AAAA-MM-DD).
export function prepararPosicion(campos: CamposPosicion, existente: Posicion | undefined, hoy: string, contexto: ContextoPosicion): { errores: ErroresPosicion; posicion: Posicion | null } {
  // ISIN y símbolo limpios.
  const isin = normalizarIsin(campos.isin);
  // El símbolo, en mayúsculas y sin espacios.
  const simbolo = normalizarSimbolo(campos.simbolo);
  // ¿Cotiza?
  const cotiza = isin !== '' || simbolo !== '';
  // Participaciones escritas (null si vacías o mal escritas).
  const leidas = parsearCantidad(campos.participaciones);
  // Redondeadas a 8 decimales.
  const participaciones = leidas === null ? null : redondearParticipaciones(leidas);
  // Precio de compra (null si vacío o mal escrito).
  const precioCompra = parsearCantidad(campos.precioCompra);
  // Valor escrito (null si vacío o mal escrito).
  const valor = parsearImporte(campos.valor);
  // ¿Se han escrito participaciones?
  const hayParticipaciones = campos.participaciones.trim() !== '';
  // Clave del precio con lo escrito.
  const clave = clavePrecio({ tipo: campos.tipo, isin: isin || undefined, simbolo: simbolo || undefined });
  // Posición que ya existía con un valor pero sin participaciones, y se deja así.
  const sinContar = !hayParticipaciones && existente?.participaciones === null && existente.valorReferencia > 0;
  // Posición estimada a la que se le cambia el valor de mercado sin tocar sus participaciones: ya no valen.
  const otroValor = !!existente?.estimadas && existente.participaciones === participaciones && clave !== null && clave !== clavePrecio(existente);
  // En los dos casos (si cotiza) se esperará al precio para calcularlas desde el valor conocido.
  const esperar = cotiza && (sinContar || otroValor);

  // Errores de cada campo.
  const errores: ErroresPosicion = {
    // Nombre obligatorio.
    nombre: campos.nombre.trim() === '' ? t('Escribe un nombre para la inversión') : null,
    // ISIN, si se escribe, con su dígito de control.
    isin: isin !== '' && !esIsinValido(isin) ? t('Revisa el ISIN: son 12 caracteres y alguno no cuadra') : null,
    // Símbolo, si se escribe, con una forma que se pueda consultar.
    simbolo: simbolo !== '' && !esSimbolo(simbolo) ? t('Revisa el símbolo: empieza por letra o número y solo admite letras, números, punto, guion, = y ^ (20 como mucho)') : null,
    // Obligatorias si cotiza; si se escriben, mayores que 0.
    participaciones: !esperar && (cotiza || hayParticipaciones) && !(participaciones !== null && participaciones > 0) ? t('Escribe cuántas participaciones tienes, por ejemplo 12,5') : null,
    // El precio de compra es opcional, pero positivo.
    precioCompra: campos.precioCompra.trim() !== '' && !(precioCompra !== null && precioCompra > 0) ? t('Escribe un precio válido, por ejemplo 25,40') : null,
    // El valor es obligatorio si no cotiza.
    valor: !cotiza && !(valor !== null && valor >= 0) ? t('Escribe el valor actual, por ejemplo 1500') : null,
  };
  // Con algún error no hay nada que guardar.
  if (Object.values(errores).some((error) => error !== null)) return { errores, posicion: null };

  // Precio de mercado conocido (en la moneda de la app).
  const precio = precioDe({ tipo: campos.tipo, isin: isin || undefined, simbolo: simbolo || undefined }, contexto.precios, contexto.moneda)?.precio ?? null;
  // ¿Siguen igual las participaciones?
  const mismas = !!existente && existente.participaciones === participaciones;
  // Valor de referencia de la posición.
  let referencia: number;
  // Lo que no cotiza: lo escrito.
  if (!cotiza) referencia = valor as number;
  // Esperando precio: el valor que ya se conocía (o el que se acabe de escribir).
  else if (esperar) referencia = sinContar ? valor ?? (existente as Posicion).valorReferencia : (existente as Posicion).valorReferencia;
  // Con precio: a precio de mercado.
  else if (precio !== null) referencia = redondear((participaciones as number) * precio);
  // Sin precio y sin cambios en las participaciones: el que ya tenía.
  else if (mismas) referencia = existente.valorReferencia;
  // Sin precio y con otras participaciones: en proporción a lo de antes.
  else if (existente?.participaciones) referencia = redondear((existente.valorReferencia * (participaciones as number)) / existente.participaciones);
  // Nueva sin precio: lo escrito, o lo que costó, o nada hasta que llegue el precio.
  else referencia = valor ?? redondear((participaciones as number) * (precioCompra ?? 0));

  // Posición lista para guardar.
  const posicion: Posicion = {
    ...existente, // Conservamos cualquier otro dato.
    id: existente?.id ?? contexto.nuevoId(), // Id.
    cuentaId: contexto.cuentaId, // Cuenta.
    nombre: campos.nombre.trim(), // Nombre.
    tipo: campos.tipo, // Tipo.
    isin: isin || undefined, // ISIN (o nada).
    simbolo: simbolo || undefined, // Símbolo (o nada).
    participaciones: esperar ? null : participaciones, // Participaciones (null = esperando precio).
    estimadas: !esperar && mismas && existente.estimadas ? true : undefined, // Siguen siendo estimadas solo si no se han tocado.
    valorReferencia: referencia, // Valor.
    fechaReferencia: existente && existente.valorReferencia === referencia ? existente.fechaReferencia : hoy, // La fecha solo cambia si cambia el valor.
    precioCompra, // Precio de compra (o null).
  };
  // Quitamos los campos vacíos.
  for (const campo of ['isin', 'simbolo', 'estimadas'] as const) if (posicion[campo] === undefined) delete posicion[campo];
  // Sin errores.
  return { errores, posicion };
}

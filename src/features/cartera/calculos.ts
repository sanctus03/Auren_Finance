// =============================================================================
// CARTERA DE INVERSIÓN · CÁLCULOS
// -----------------------------------------------------------------------------
// Funciones "puras" (no dependen de la pantalla ni del almacenamiento): cuánto
// vale cada posición y cada cuenta, cuánto ha cambiado hoy, cuánto se ha ganado
// y la comprobación de los códigos ISIN.
// =============================================================================

// Redondeo a céntimos.
import { redondear, type CodigoMoneda } from '@/compartido/formato';
// Tipo de las cuentas.
import type { Cuenta } from '@/features/cuentas/tipos';
// La comprobación del ISIN, la misma que usa el servidor.
import { esIsin } from './precios/contrato';
// Tipos de la cartera.
import type { Posicion, PrecioMercado, Precios } from './tipos';

// Redondea a 8 decimales (las participaciones de un fondo o una cripto llevan muchos).
export function redondearParticipaciones(cantidad: number): number {
  // Multiplicamos por cien millones, redondeamos y dividimos.
  return Math.round(cantidad * 1e8) / 1e8;
}

// Con qué clave se busca el precio de una posición (null = no tiene mercado: valor fijo).
export function clavePrecio(posicion: Pick<Posicion, 'tipo' | 'isin' | 'simbolo'>): string | null {
  // Los fondos se buscan por su ISIN.
  if (posicion.tipo === 'fondo' && posicion.isin) return posicion.isin;
  // El resto, por el símbolo y, si no lo hay, por el ISIN.
  return posicion.simbolo || posicion.isin || null;
}

// Precio utilizable de una posición: el de su clave y en la moneda de la app (null si no lo hay).
export function precioDe(posicion: Pick<Posicion, 'tipo' | 'isin' | 'simbolo'>, precios: Precios, moneda: CodigoMoneda): PrecioMercado | null {
  // Clave de la posición.
  const clave = clavePrecio(posicion);
  // Sin clave no hay precio.
  if (!clave) return null;
  // Precio guardado.
  const precio = precios[clave];
  // Solo vale si está en la moneda de la app.
  return precio && precio.moneda === moneda ? precio : null;
}

// Valor de una posición: participaciones × precio; si falta alguno, su último valor conocido.
export function valorPosicion(posicion: Posicion, precios: Precios, moneda: CodigoMoneda): number {
  // Precio en la moneda de la app.
  const precio = precioDe(posicion, precios, moneda);
  // Con precio y participaciones, a precio de mercado.
  if (precio && posicion.participaciones !== null) return redondear(posicion.participaciones * precio.precio);
  // Si no, el valor de la última vez.
  return posicion.valorReferencia;
}

// Valor de un grupo de posiciones.
export function valorCartera(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): number {
  // Sumamos y redondeamos a céntimos.
  return redondear(posiciones.reduce((suma, p) => suma + valorPosicion(p, precios, moneda), 0));
}

// Posiciones de una cuenta.
export function posicionesDeCuenta(posiciones: Posicion[], cuentaId: string): Posicion[] {
  // Solo las que apuntan a ella.
  return posiciones.filter((p) => p.cuentaId === cuentaId);
}

// Las cuentas con el saldo = efectivo + cartera. Las que no tienen posiciones son EL MISMO objeto
// (y si ninguna tiene, la misma lista), para que nada se vuelva a dibujar sin motivo.
export function cuentasValoradas(cuentas: Cuenta[], posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): Cuenta[] {
  // ¿Ha cambiado alguna?
  let cambia = false;
  // Recorremos las cuentas.
  const valoradas = cuentas.map((cuenta) => {
    // Sus posiciones.
    const suyas = posicionesDeCuenta(posiciones, cuenta.id);
    // Sin posiciones, la cuenta tal cual.
    if (suyas.length === 0) return cuenta;
    // Alguna cambia.
    cambia = true;
    // Copia con el saldo total.
    return { ...cuenta, saldo: redondear(cuenta.saldo + valorCartera(suyas, precios, moneda)) };
  });
  // La lista original si no había ninguna cartera.
  return cambia ? valoradas : cuentas;
}

// Lo que cambió la cartera en el último día publicado (null si ningún precio trae el cambio).
export function variacionDia(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): { importe: number; porcentaje: number } | null {
  // Valor de hoy y de ayer de las posiciones que se pueden comparar.
  let hoy = 0;
  // Valor de ayer.
  let ayer = 0;
  // Recorremos las posiciones.
  for (const posicion of posiciones) {
    // Su precio.
    const precio = precioDe(posicion, precios, moneda);
    // Sin precio, sin participaciones o sin cambio del día (o un -100 % imposible de deshacer): no cuenta.
    if (!precio || posicion.participaciones === null || precio.cambioDia === null || precio.cambioDia <= -100) continue;
    // Valor actual.
    const valor = valorPosicion(posicion, precios, moneda);
    // Se suma a hoy.
    hoy += valor;
    // Y lo que valía ayer: valor / (1 + cambio).
    ayer += valor / (1 + precio.cambioDia / 100);
  }
  // Nada que comparar.
  if (ayer <= 0) return null;
  // Diferencia en dinero y en porcentaje.
  return { importe: redondear(hoy - ayer), porcentaje: redondear(((hoy - ayer) / ayer) * 100) };
}

// Resultado de una ganancia.
export interface Ganancia {
  invertido: number; // Lo que costó.
  ganancia: number; // Valor actual menos lo que costó (negativo si se pierde).
  porcentaje: number; // Ganancia sobre lo invertido, en %.
}

// Junta lo invertido y lo ganado en el resultado.
function ganancia(invertido: number, ganado: number): Ganancia {
  // Con el porcentaje sobre lo invertido.
  return { invertido: redondear(invertido), ganancia: redondear(ganado), porcentaje: redondear((ganado / invertido) * 100) };
}

// Ganancia de una posición (null si no se sabe el precio de compra o las participaciones).
export function gananciaPosicion(posicion: Posicion, precios: Precios, moneda: CodigoMoneda): Ganancia | null {
  // Hacen falta las dos cosas.
  if (!posicion.precioCompra || posicion.precioCompra <= 0 || posicion.participaciones === null) return null;
  // Lo que costó.
  const invertido = redondear(posicion.participaciones * posicion.precioCompra);
  // Sin coste no hay porcentaje.
  if (invertido <= 0) return null;
  // Valor actual menos coste.
  return ganancia(invertido, valorPosicion(posicion, precios, moneda) - invertido);
}

// Ganancia de toda una cartera (solo de las posiciones de las que se conoce el coste).
export function gananciaCartera(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): Ganancia | null {
  // Las ganancias que se pueden calcular.
  const ganancias = posiciones.map((p) => gananciaPosicion(p, precios, moneda)).filter((g): g is Ganancia => g !== null);
  // Ninguna.
  if (ganancias.length === 0) return null;
  // Sumas de lo invertido y lo ganado.
  return ganancia(
    ganancias.reduce((suma, g) => suma + g.invertido, 0), // Invertido.
    ganancias.reduce((suma, g) => suma + g.ganancia, 0), // Ganado.
  );
}

// Peso de cada posición en la cartera, de mayor a menor.
export function repartoCartera(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): { id: string; nombre: string; valor: number; porcentaje: number }[] {
  // Valor total.
  const total = valorCartera(posiciones, precios, moneda);
  // Cada posición con su parte.
  return posiciones
    .map((p) => {
      // Su valor.
      const valor = valorPosicion(p, precios, moneda);
      // Datos para el gráfico.
      return { id: p.id, nombre: p.nombre, valor, porcentaje: total > 0 ? redondear((valor / total) * 100) : 0 };
    })
    .sort((a, b) => b.valor - a.valor); // Primero las grandes.
}

// Calcula las participaciones que faltaban de las posiciones cuyo precio ya se conoce.
// Devuelve la MISMA lista si no cambia nada.
export function fijarParticipaciones(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): Posicion[] {
  // ¿Ha cambiado alguna?
  let cambia = false;
  // Recorremos las posiciones.
  const fijadas = posiciones.map((posicion) => {
    // Precio en la moneda de la app.
    const precio = precioDe(posicion, precios, moneda);
    // Ya las tiene, no hay precio o no hay valor que repartir: igual.
    if (posicion.participaciones !== null || !precio || !(precio.precio > 0) || !(posicion.valorReferencia > 0)) return posicion;
    // Alguna cambia.
    cambia = true;
    // Participaciones = valor / precio (marcadas como estimadas).
    return { ...posicion, participaciones: redondearParticipaciones(posicion.valorReferencia / precio.precio), estimadas: true };
  });
  // La lista original si no cambió nada.
  return cambia ? fijadas : posiciones;
}

// Días del precio más antiguo y del más reciente que usa la cartera (null si no usa ninguno).
export function fechaPrecios(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): { antigua: string; reciente: string } | null {
  // Fechas de los precios que de verdad se usan (con participaciones), ordenadas.
  const fechas = posiciones
    .filter((p) => p.participaciones !== null) // Sin participaciones el precio no se usa.
    .map((p) => precioDe(p, precios, moneda)?.fecha) // Fecha de su precio.
    .filter((fecha): fecha is string => !!fecha) // Solo las que existen.
    .sort(); // 'AAAA-MM-DD' se ordena como texto.
  // Sin ninguna, nada.
  return fechas.length === 0 ? null : { antigua: fechas[0], reciente: fechas[fechas.length - 1] };
}

// Quita los espacios de un símbolo de mercado y lo pasa a mayúsculas.
export function normalizarSimbolo(texto: string): string {
  // Mayúsculas y sin espacios (los puntos y guiones son parte del símbolo).
  return texto.replace(/\s/g, '').toUpperCase();
}

// Quita espacios, guiones y puntos de un ISIN y lo pasa a mayúsculas.
export function normalizarIsin(texto: string): string {
  // Mayúsculas y sin separadores.
  return texto.toUpperCase().replace(/[\s.-]/g, '');
}

// ¿Es un ISIN válido tal como se escribe? Se limpia y se comprueba con la regla del contrato de precios.
export function esIsinValido(texto: string): boolean {
  // La forma y el dígito de control.
  return esIsin(normalizarIsin(texto));
}

// Una línea de la cartera: su peso y lo que hace falta para enseñarla.
export interface LineaCartera {
  id: string; // Id de la posición.
  posicion: Posicion; // La posición.
  valor: number; // Lo que vale.
  porcentaje: number; // Peso en la cartera.
  clave: string | null; // Clave de su precio (null = valor fijo).
  precio: PrecioMercado | null; // Su precio, si se conoce en la moneda de la app.
  cambioDia: number | null; // % del último día (null si ese precio no se está usando o no lo trae).
}

// Todo lo que se enseña de un grupo de posiciones.
export interface ResumenCartera {
  valor: number; // Valor total.
  ultimoDia: { importe: number; porcentaje: number } | null; // Cambio del último día publicado.
  ganancia: Ganancia | null; // Ganancia, si se sabe algún precio de compra.
  fechasPrecios: { antigua: string; reciente: string } | null; // De qué días son los precios usados.
  lineas: LineaCartera[]; // Una por posición, de mayor a menor.
  claves: string[]; // Claves de las que tienen mercado (puede haber repetidas).
}

// Valora un grupo de posiciones de una vez: lo que antes calculaba cada pantalla por su cuenta.
export function resumirCartera(posiciones: Posicion[], precios: Precios, moneda: CodigoMoneda): ResumenCartera {
  // Cada línea con su posición, su precio y su cambio.
  const lineas = repartoCartera(posiciones, precios, moneda).map(({ id, valor, porcentaje }) => {
    // La posición de esta línea.
    const posicion = posiciones.find((p) => p.id === id) as Posicion;
    // Su precio.
    const precio = precioDe(posicion, precios, moneda);
    // Sin participaciones el precio no se usa, así que su cambio tampoco.
    const cambioDia = posicion.participaciones === null ? null : precio?.cambioDia ?? null;
    // La línea completa.
    return { id, posicion, valor, porcentaje, clave: clavePrecio(posicion), precio, cambioDia };
  });
  // El resumen entero.
  return {
    valor: valorCartera(posiciones, precios, moneda), // Total.
    ultimoDia: variacionDia(posiciones, precios, moneda), // Último día.
    ganancia: gananciaCartera(posiciones, precios, moneda), // Ganancia.
    fechasPrecios: fechaPrecios(posiciones, precios, moneda), // Fechas.
    lineas, // Líneas.
    claves: posiciones.map(clavePrecio).filter((c): c is string => !!c), // Con mercado.
  };
}

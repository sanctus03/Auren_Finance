// =============================================================================
// TEMA VISUAL (MODO CLARO Y MODO OSCURO)
// -----------------------------------------------------------------------------
// Aquí se definen los colores, espacios, bordes y tamaños de letra de toda la
// aplicación. Hay DOS paletas de colores con los mismos nombres: una para el
// modo claro y otra para el modo oscuro. Cada pantalla pide los colores con el
// hook useTema() y así cambia sola cuando el usuario cambia el modo en
// Configuración.
//
// Desde la 1.6.5 la app tiene estética de CRISTAL (como el "Liquid Glass" de
// iOS): las tarjetas y barras son translúcidas, con un canto luminoso arriba y
// una sombra suave que las despega del fondo, y detrás hay unas manchas de luz
// de colores (el "aura") que se ven a través del cristal. Si el usuario elige
// "Transparencia: sólida" en Ajustes, se usan las versiones SÓLIDAS de las
// paletas (mismos nombres, superficies opacas y sin desenfoque).
//
// Desde la 1.6.6 todo tiene RELIEVE 3D y, desde la 1.6.7, forma de BURBUJA:
// cada tarjeta es cristal con los bordes REDONDEADOS (sin cantos planos), con
// la luz llegando desde arriba a la izquierda: brillo siguiendo la curva de
// arriba, un halo claro por dentro de todos los bordes (el borde curvo brilla
// más, como en una burbuja), luz que atraviesa el cristal en el borde de abajo
// (como en el cristal de iOS) y la curva de abajo un poco más oscura. Los campos y carriles están HUNDIDOS
// en el cristal y los iconos van en LENTES redondas con un reflejo de esfera.
// Las funciones para todo esto están al final (superficieCristal, hueco,
// relieveInterior, lente y gel).
//
// Cómo se usa en un componente:
//   const { colores, texto } = useTema();      // Colores y estilos de texto del modo actual.
//   const estilos = useEstilos();              // Estilos del componente (ver crearEstilos).
// =============================================================================

// StyleSheet crea estilos; useColorScheme dice si el móvil está en modo claro u oscuro; Platform distingue la web.
import { Platform, StyleSheet, useColorScheme } from 'react-native';

// Almacén de datos: ahí se guarda la apariencia elegida por el usuario.
import { useAlmacen } from '@/datos/almacen';
// Preferencia de transparencia (cristal o sólida).
import { useEfectos } from './efectos/efectos';
// Oscurecedor de colores (está con la geometría de los quesitos, que también lo usa).
import { sombrear } from './componentes/geometria3d';

// -----------------------------------------------------------------------------
// Paletas de colores
// -----------------------------------------------------------------------------
// Lista de todos los colores que usa la app. Las dos paletas tienen estos nombres.
export interface Colores {
  fondo: string; // Fondo de todas las pantallas.
  tarjeta: string; // Fondo de las tarjetas (las cajas).
  tarjetaSuave: string; // Fondo de zonas dentro de una tarjeta (un poco distinto del de la tarjeta).
  texto: string; // Color principal del texto.
  textoSecundario: string; // Texto menos importante: etiquetas, ayudas.
  borde: string; // Líneas de separación y bordes.
  primario: string; // Color de la marca: botones, pestaña activa, enlaces.
  primarioSuave: string; // Versión suave del color principal para fondos.
  sobrePrimario: string; // Color del texto que va encima de un fondo de color principal.
  ingreso: string; // Verde para el dinero que entra.
  ingresoSuave: string; // Verde muy suave para fondos.
  gasto: string; // Rojo para el dinero que sale.
  gastoSuave: string; // Rojo muy suave para fondos de avisos graves.
  aviso: string; // Naranja para avisos (vas justo de presupuesto).
  avisoSuave: string; // Naranja muy suave para fondos de avisos.
  ahorro: string; // Azul de la parte de ahorro del reparto.
  inversion: string; // Morado de la parte de inversión del reparto.
  presupuestoGasto: string; // Ámbar de la parte de gasto del reparto.
  blanco: string; // Blanco puro (texto sobre bloques de color).
  degradadoInicio: string; // Color de arriba a la izquierda del bloque del dinero total.
  degradadoFin: string; // Color de abajo a la derecha del bloque del dinero total.
  sombra: string; // Color de las sombras de las tarjetas.
  // ----- Cristal (1.6.5) -----
  cristal: string; // Relleno translúcido de las tarjetas de cristal.
  cristalBarra: string; // Relleno algo más opaco de las barras flotantes (pestañas, cabecera) y de las hojas.
  cristalBorde: string; // Canto fino del cristal.
  cristalBrillo: string; // Reflejo de luz en el canto de arriba (da sensación de volumen).
  cristalReflejo: string; // Reflejo diagonal sobre el cristal (brillo de la esquina de arriba a la izquierda).
  cristalSombra: string; // Sombra que proyecta el cristal sobre el fondo.
  aura1: string; // Mancha de luz de arriba a la izquierda (verde de la marca).
  aura2: string; // Mancha de luz de arriba a la derecha (azul).
  aura3: string; // Mancha de luz de abajo a la derecha (morado).
  aura4: string; // Mancha de luz de abajo a la izquierda (ámbar).
  velo: string; // Fondo oscurecido detrás de las ventanas que suben desde abajo.
  // ----- Relieve 3D (1.6.6) -----
  cristalCaustica: string; // Luz que atraviesa el cristal y sale por el borde de abajo (como en iOS).
  relieveLuz: string; // Brillo del canto de arriba de cualquier relieve (también en modo sólido).
  relieveBajo: string; // Sombra interior de abajo: hace que las superficies parezcan abombadas.
  cantoSombra: string; // Sombra pegada y suave bajo cada burbuja (su parte de abajo es redonda).
  burbujaBorde: string; // Halo claro por dentro de los bordes (1.6.7): el borde curvo del cristal brilla más.
  huecoSombra: string; // Sombra de dentro de los campos y carriles hundidos.
  huecoLuz: string; // Luz que pilla el borde de abajo de un hueco (el "labio" de abajo).
}

// Paleta del MODO CLARO: fondos claros y texto oscuro.
export const paletaClara: Colores = {
  fondo: '#F2F4F7', // Gris muy claro.
  tarjeta: '#FFFFFF', // Blanco.
  tarjetaSuave: 'rgba(241, 245, 249, 0.66)', // Hueco de cristal algo más gris (campos y zonas dentro de una tarjeta).
  texto: '#0F172A', // Azul pizarra casi negro.
  textoSecundario: '#5B6B82', // Gris pizarra (un punto más oscuro para leerse bien sobre el cristal).
  borde: 'rgba(100, 116, 139, 0.2)', // Gris pizarra translúcido (líneas y bordes sobre el cristal).
  primario: '#0E7C66', // Verde azulado de la marca.
  primarioSuave: '#E2F3EF', // Verde azulado muy claro.
  sobrePrimario: '#FFFFFF', // Texto blanco sobre el verde.
  ingreso: '#15803D', // Verde.
  ingresoSuave: '#E6F5EA', // Verde muy claro.
  gasto: '#DC2626', // Rojo.
  gastoSuave: '#FDECEC', // Rojo muy claro.
  aviso: '#B45309', // Ámbar oscuro: se lee bien como texto sobre el cristal claro (4,6:1; el naranja de antes daba 2,9:1).
  avisoSuave: '#FEF3E2', // Naranja muy claro.
  ahorro: '#2563EB', // Azul.
  inversion: '#7C3AED', // Morado.
  presupuestoGasto: '#F59E0B', // Ámbar.
  blanco: '#FFFFFF', // Blanco.
  degradadoInicio: '#109A7E', // Verde azulado claro.
  degradadoFin: '#0A5A55', // Verde azulado oscuro.
  sombra: '#0F172A', // Sombra azulada muy suave (se usa con poca opacidad).
  cristal: 'rgba(255, 255, 255, 0.55)', // Blanco translúcido.
  cristalBarra: 'rgba(255, 255, 255, 0.72)', // Blanco translúcido algo más tapado.
  cristalBorde: 'rgba(255, 255, 255, 0.85)', // Canto blanco casi opaco.
  cristalBrillo: 'rgba(255, 255, 255, 0.95)', // Reflejo blanco.
  cristalReflejo: 'rgba(255, 255, 255, 0.45)', // Brillo diagonal.
  cristalSombra: 'rgba(30, 50, 80, 0.14)', // Sombra azulada suave.
  aura1: 'rgba(45, 212, 191, 0.55)', // Verde agua.
  aura2: 'rgba(96, 165, 250, 0.45)', // Azul cielo.
  aura3: 'rgba(167, 139, 250, 0.42)', // Lavanda.
  aura4: 'rgba(251, 191, 36, 0.28)', // Ámbar muy suave.
  velo: 'rgba(15, 23, 42, 0.28)', // Gris azulado transparente.
  cristalCaustica: 'rgba(255, 255, 255, 0.55)', // Luz blanca por el borde de abajo.
  relieveLuz: 'rgba(255, 255, 255, 0.95)', // Brillo blanco casi opaco.
  relieveBajo: 'rgba(30, 50, 80, 0.12)', // Sombra azulada suave.
  cantoSombra: 'rgba(100, 116, 139, 0.3)', // Gris pizarra translúcido.
  burbujaBorde: 'rgba(255, 255, 255, 0.75)', // Halo blanco en los bordes.
  huecoSombra: 'rgba(30, 50, 80, 0.16)', // Sombra azulada de dentro de los huecos.
  huecoLuz: 'rgba(255, 255, 255, 0.9)', // Labio blanco.
};

// Paleta del MODO OSCURO: fondos oscuros y texto claro. Los colores de marca son
// algo más claros para que se lean bien sobre el fondo oscuro.
export const paletaOscura: Colores = {
  fondo: '#0B1016', // Casi negro azulado.
  tarjeta: '#141B24', // Gris azulado muy oscuro.
  tarjetaSuave: 'rgba(8, 12, 20, 0.32)', // Hueco de cristal algo más oscuro (campos y zonas dentro de una tarjeta).
  texto: '#E8EDF3', // Blanco roto.
  textoSecundario: '#9AA9BD', // Gris azulado claro.
  borde: 'rgba(148, 163, 184, 0.18)', // Gris azulado translúcido.
  primario: '#34C3A3', // Verde azulado luminoso.
  primarioSuave: '#12302B', // Verde azulado muy oscuro.
  sobrePrimario: '#04231C', // Texto casi negro sobre el verde luminoso (se lee mejor que el blanco).
  ingreso: '#4ADE80', // Verde claro.
  ingresoSuave: '#11291B', // Verde muy oscuro.
  gasto: '#F87171', // Rojo claro.
  gastoSuave: '#2E1518', // Rojo muy oscuro.
  aviso: '#FBBF24', // Ámbar claro.
  avisoSuave: '#2D2210', // Ámbar muy oscuro.
  ahorro: '#60A5FA', // Azul claro.
  inversion: '#A78BFA', // Morado claro.
  presupuestoGasto: '#FBBF24', // Ámbar claro.
  blanco: '#FFFFFF', // Blanco.
  degradadoInicio: '#11735F', // Verde azulado.
  degradadoFin: '#0A3B3A', // Verde azulado muy oscuro.
  sombra: '#000000', // Negro.
  cristal: 'rgba(30, 41, 59, 0.42)', // Pizarra translúcida.
  cristalBarra: 'rgba(17, 24, 34, 0.70)', // Pizarra muy oscura translúcida.
  cristalBorde: 'rgba(255, 255, 255, 0.10)', // Canto blanco muy tenue.
  cristalBrillo: 'rgba(255, 255, 255, 0.16)', // Reflejo tenue.
  cristalReflejo: 'rgba(255, 255, 255, 0.06)', // Brillo diagonal muy tenue.
  cristalSombra: 'rgba(0, 0, 0, 0.55)', // Sombra negra.
  aura1: 'rgba(16, 185, 150, 0.36)', // Verde agua profundo.
  aura2: 'rgba(37, 99, 235, 0.34)', // Azul profundo.
  aura3: 'rgba(124, 58, 237, 0.32)', // Morado profundo.
  aura4: 'rgba(217, 119, 6, 0.18)', // Ámbar muy tenue.
  velo: 'rgba(0, 0, 0, 0.5)', // Negro transparente.
  cristalCaustica: 'rgba(255, 255, 255, 0.09)', // Luz tenue por el borde de abajo.
  relieveLuz: 'rgba(255, 255, 255, 0.17)', // Brillo tenue.
  relieveBajo: 'rgba(0, 0, 0, 0.32)', // Sombra negra suave.
  cantoSombra: 'rgba(0, 0, 0, 0.55)', // Negro translúcido.
  burbujaBorde: 'rgba(255, 255, 255, 0.1)', // Halo tenue en los bordes.
  huecoSombra: 'rgba(0, 0, 0, 0.5)', // Sombra negra de dentro de los huecos.
  huecoLuz: 'rgba(255, 255, 255, 0.07)', // Labio apenas iluminado.
};

// Versión SÓLIDA de una paleta (opción "Transparencia: sólida"): el cristal pasa a ser opaco,
// sin reflejos y con el fondo liso (sin manchas de luz). Se lee mejor y gasta menos.
// "huecos" y "bordes" son los colores opacos de las zonas interiores y de las líneas.
function paletaSolida(p: Colores, huecos: string, bordes: string): Colores {
  // Copiamos la paleta y cambiamos solo lo del cristal.
  return {
    ...p, // Resto de colores igual.
    tarjetaSuave: huecos, // Zonas interiores opacas.
    borde: bordes, // Líneas opacas.
    cristal: p.tarjeta, // Tarjetas opacas.
    cristalBarra: p.tarjeta, // Barras opacas.
    cristalBorde: bordes, // Borde gris normal.
    cristalBrillo: 'rgba(255, 255, 255, 0)', // Sin reflejo.
    cristalReflejo: 'rgba(255, 255, 255, 0)', // Sin brillo diagonal.
    aura1: 'rgba(0, 0, 0, 0)', // Sin manchas de luz.
    aura2: 'rgba(0, 0, 0, 0)', // Sin manchas de luz.
    aura3: 'rgba(0, 0, 0, 0)', // Sin manchas de luz.
    aura4: 'rgba(0, 0, 0, 0)', // Sin manchas de luz.
    cristalCaustica: 'rgba(255, 255, 255, 0)', // Sin luz que atraviese (no es cristal).
    burbujaBorde: p === paletaOscura ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.6)', // Halo más discreto (superficies opacas).
  };
}

// Paleta clara sólida.
export const paletaClaraSolida: Colores = paletaSolida(paletaClara, '#F6F8FA', '#E3E8EF');
// Paleta oscura sólida.
export const paletaOscuraSolida: Colores = paletaSolida(paletaOscura, '#1A2330', '#243041');

// ¿Es una de las dos paletas oscuras? (para las sombras, que solo se notan en claro).
export function esPaletaOscura(c: Colores): boolean {
  // Comparamos con las dos versiones de la paleta oscura.
  return c === paletaOscura || c === paletaOscuraSolida;
}

// -----------------------------------------------------------------------------
// Medidas (iguales en los dos modos)
// -----------------------------------------------------------------------------
// Espaciados estándar en píxeles para márgenes y rellenos (de menor a mayor).
export const espacio = {
  xs: 4, // Muy pequeño.
  s: 8, // Pequeño.
  m: 12, // Mediano.
  l: 16, // Grande (el margen habitual de las pantallas).
  xl: 24, // Muy grande.
  xxl: 32, // Enorme.
} as const;

// Radios de las esquinas redondeadas (más redondas desde la 1.6.7, para el aspecto de burbuja).
export const radio = {
  s: 10, // Esquinas poco redondeadas (botones pequeños).
  m: 16, // Esquinas medianas (campos de texto).
  l: 26, // Esquinas muy redondeadas (tarjetas de cristal).
  total: 999, // Círculo o "píldora" completa.
} as const;

// Tamaños de letra.
export const tipografia = {
  enorme: 34, // Cifras destacadas (por ejemplo, el dinero disponible).
  titulo: 22, // Títulos de sección.
  subtitulo: 17, // Subtítulos y títulos de tarjeta.
  normal: 15, // Texto normal.
  campo: 16, // Lo que se escribe en los campos: con menos de 16, el iPhone amplía la página al tocar un campo.
  pequeno: 13, // Texto pequeño: notas y etiquetas.
  diminuto: 11, // Texto muy pequeño: ejes de los gráficos.
} as const;

// Ancho máximo del contenido para que en tablets y web no quede demasiado ancho.
export const anchoMaximo = 720;

// -----------------------------------------------------------------------------
// Estilos de texto reutilizables (uno por cada paleta)
// -----------------------------------------------------------------------------
// Crea los estilos de texto con los colores de una paleta.
function crearEstilosTexto(c: Colores) {
  // Devolvemos la hoja de estilos.
  return StyleSheet.create({
    // Título grande de una sección.
    titulo: { fontSize: tipografia.titulo, fontWeight: '800', color: c.texto, letterSpacing: -0.3 },
    // Subtítulo o título de una tarjeta.
    subtitulo: { fontSize: tipografia.subtitulo, fontWeight: '700', color: c.texto, letterSpacing: -0.2 },
    // Texto normal.
    normal: { fontSize: tipografia.normal, color: c.texto },
    // Texto secundario, más pequeño y en gris.
    secundario: { fontSize: tipografia.pequeno, color: c.textoSecundario, lineHeight: 18 },
    // Cifra grande y en negrita.
    cifra: { fontSize: tipografia.enorme, fontWeight: '800', color: c.texto, letterSpacing: -0.5 },
    // Encabezado de sección fuera de las tarjetas (pequeño, en mayúsculas y gris).
    seccion: { fontSize: 12, fontWeight: '700', color: c.textoSecundario, letterSpacing: 0.8, textTransform: 'uppercase' },
  });
}

// Tipo de los estilos de texto (el mismo para las dos paletas).
export type EstilosTexto = ReturnType<typeof crearEstilosTexto>;

// Todo lo que depende del modo: la paleta, los estilos de texto y si es oscuro.
export interface Tema {
  colores: Colores; // Paleta de colores.
  texto: EstilosTexto; // Estilos de texto con esos colores.
  oscuro: boolean; // true si es el modo oscuro.
  cristal: boolean; // true si las superficies son de cristal (false = sólidas).
}

// Tema claro ya preparado (se crea una sola vez al abrir la app).
export const temaClaro: Tema = { colores: paletaClara, texto: crearEstilosTexto(paletaClara), oscuro: false, cristal: true };
// Tema oscuro ya preparado.
export const temaOscuro: Tema = { colores: paletaOscura, texto: crearEstilosTexto(paletaOscura), oscuro: true, cristal: true };
// Tema claro con superficies sólidas.
const temaClaroSolido: Tema = { colores: paletaClaraSolida, texto: crearEstilosTexto(paletaClaraSolida), oscuro: false, cristal: false };
// Tema oscuro con superficies sólidas.
const temaOscuroSolido: Tema = { colores: paletaOscuraSolida, texto: crearEstilosTexto(paletaOscuraSolida), oscuro: true, cristal: false };

// Elige uno de los cuatro temas ya preparados.
export function elegirTema(oscuro: boolean, cristal: boolean): Tema {
  // Oscuro o claro, con cristal o sólido.
  if (oscuro) return cristal ? temaOscuro : temaOscuroSolido;
  // Claro.
  return cristal ? temaClaro : temaClaroSolido;
}

// -----------------------------------------------------------------------------
// Apariencia elegida por el usuario
// -----------------------------------------------------------------------------
// 'claro' y 'oscuro' fuerzan un modo; 'sistema' sigue el modo del móvil.
export type Apariencia = 'claro' | 'oscuro' | 'sistema';

// Decide si se usa el modo oscuro según la elección del usuario y el modo del móvil.
export function usarModoOscuro(apariencia: Apariencia, modoSistema: string | null | undefined): boolean {
  // Si el usuario eligió un modo concreto, se respeta.
  if (apariencia !== 'sistema') return apariencia === 'oscuro';
  // Si eligió "automático", seguimos al móvil.
  return modoSistema === 'dark';
}

// Hook que devuelve el tema actual. Las pantallas se vuelven a dibujar solas cuando cambia.
export function useTema(): Tema {
  // Modo elegido en Configuración.
  const apariencia = useAlmacen((estado) => estado.apariencia);
  // Idioma elegido: no se usa aquí, pero así todas las pantallas (que usan useTema) se
  // vuelven a dibujar con los textos traducidos en cuanto cambias el idioma.
  useAlmacen((estado) => estado.idioma);
  // Transparencia elegida en Ajustes → Apariencia (cristal o sólida).
  const transparencia = useEfectos((estado) => estado.transparencia);
  // Modo del móvil (o del navegador): 'light', 'dark' o null.
  const modoSistema = useColorScheme();
  // Devolvemos el tema que toca (claro u oscuro, con cristal o sólido).
  return elegirTema(usarModoOscuro(apariencia, modoSistema), transparencia === 'cristal');
}

// -----------------------------------------------------------------------------
// Estilos que dependen del modo
// -----------------------------------------------------------------------------
// Tipo de una hoja de estilos (lo que acepta StyleSheet.create).
type HojaEstilos = Parameters<typeof StyleSheet.create>[0];

// crearEstilos recibe una función que construye los estilos a partir de una paleta
// y devuelve un hook. El hook da los estilos del modo actual. Cada hoja de estilos
// se crea una sola vez por paleta y se guarda para no repetir el trabajo.
//
// Ejemplo al final de un archivo:
//   const useEstilos = crearEstilos((c) => ({ caja: { backgroundColor: c.tarjeta } }));
// Y dentro del componente:
//   const estilos = useEstilos();
export function crearEstilos<T extends HojaEstilos>(
  fabrica: (colores: Colores) => T & HojaEstilos, // Función que crea los estilos con una paleta.
): () => Readonly<T> {
  // Memoria con la hoja de estilos ya creada para cada paleta.
  const memoria = new Map<Colores, Readonly<T>>();
  // Devolvemos el hook.
  return function useEstilos(): Readonly<T> {
    // Paleta del modo actual.
    const { colores } = useTema();
    // Buscamos si ya creamos los estilos para esta paleta.
    const guardados = memoria.get(colores);
    // Si ya existen, los devolvemos tal cual.
    if (guardados) return guardados;
    // Si no, los creamos con la paleta...
    const nuevos = StyleSheet.create(fabrica(colores));
    // ...los guardamos para la próxima vez...
    memoria.set(colores, nuevos);
    // ...y los devolvemos.
    return nuevos;
  };
}

// Sombra suave para tarjetas y botones flotantes (solo se nota en modo claro).
export function sombraSuave(c: Colores, intensidad = 1) {
  // Devolvemos las propiedades de sombra para iOS, Android y web.
  return {
    shadowColor: c.sombra, // Color de la sombra.
    shadowOpacity: esPaletaOscura(c) ? 0 : 0.06 * intensidad, // Transparencia (sin sombra en modo oscuro).
    shadowRadius: 12 * intensidad, // Difuminado.
    shadowOffset: { width: 0, height: 4 * intensidad }, // Desplazamiento hacia abajo.
    elevation: esPaletaOscura(c) ? 0 : 2 * intensidad, // Sombra en Android.
  };
}

// -----------------------------------------------------------------------------
// Cristal en 3D con forma de BURBUJA (1.6.5, 1.6.6 y 1.6.7)
// -----------------------------------------------------------------------------
// La luz llega siempre desde arriba a la izquierda. Desde la 1.6.7 nada tiene
// cantos planos: cada superficie es como una burbuja o una gota de cristal con
// los bordes REDONDEADOS. Eso se consigue con varias capas de sombra por dentro
// (todas en formato CSS, válido en la web y en el móvil) que el navegador pinta
// una sola vez, así que no gastan nada al desplazar:
//   - un brillo fino que sigue el borde de arriba (la luz pega en la curva),
//   - un halo claro por dentro de TODOS los bordes (el cristal es más grueso en
//     el borde curvo y brilla más, como el borde de una burbuja),
//   - sombra suave por dentro abajo (el borde de abajo se curva hacia abajo),
//   - luz concentrada justo en el borde de abajo (la que atraviesa la curva),
//   - y por fuera solo sombras difuminadas (sin escalones), que la despegan.
// ¿Estamos en la web? (allí se puede desenfocar lo que hay detrás de una superficie).
const ES_WEB = Platform.OS === 'web';

// Sombra de una superficie de cristal en forma de burbuja (capas explicadas arriba).
// "altura" va de 1 (tarjeta) a 3 (botón flotante o ventana): cuanto más alta, más sombra.
export function sombraCristal(c: Colores, altura: 1 | 2 | 3 = 1): string {
  // Distancia y difuminado de la sombra amplia según la altura.
  const y = [0, 14, 18, 24][altura]; // Desplazamiento hacia abajo.
  const difuminado = [0, 34, 42, 56][altura]; // Difuminado.
  // Capas de la sombra, de dentro a fuera.
  return [
    `inset 0 1.5px 0.5px 0 ${c.relieveLuz}`, // Brillo fino en la curva de arriba.
    `inset 0 12px 16px -14px ${c.relieveLuz}`, // La curva de arriba se ilumina y se apaga hacia dentro.
    `inset 0 0 18px 0 ${c.burbujaBorde}`, // Halo por dentro de todos los bordes (borde redondeado).
    `inset 0 -14px 20px -16px ${c.relieveBajo}`, // La curva de abajo, en sombra.
    `inset 0 -2px 3px -1px ${c.cristalCaustica}`, // Luz que atraviesa y se concentra en el borde de abajo.
    `0 3px 6px -2px ${c.cantoSombra}`, // Sombra pegada y suave (la parte de abajo es redonda, sin canto).
    `0 ${y}px ${difuminado}px -14px ${c.cristalSombra}`, // Sombra amplia que la levanta del fondo.
  ].join(', ');
}

// Reflejos sobre el cristal (formato CSS, varias capas de degradado):
//   - una cúpula de luz arriba (el reflejo curvo de una burbuja),
//   - un reflejo amplio en la esquina de arriba a la izquierda (de donde viene la luz),
//   - un resplandor en la esquina de abajo a la derecha (la luz que atraviesa y sale),
//   - y, desde la 1.6.8, una raya de luz vertical cerca del borde derecho (la luz que se
//     refracta dentro del cristal curvo, como en un icono 3D de cristal).
export function reflejoCristal(c: Colores): string {
  // Tres degradados apilados (el primero queda encima).
  return [
    `radial-gradient(95% 42% at 50% 0%, ${c.cristalReflejo} 0%, rgba(255, 255, 255, 0) 100%)`, // Cúpula de luz arriba.
    `radial-gradient(120% 80% at 0% 0%, ${c.cristalReflejo} 0%, rgba(255, 255, 255, 0) 50%)`, // Reflejo de la esquina.
    `radial-gradient(85% 55% at 100% 112%, ${c.cristalCaustica} 0%, rgba(255, 255, 255, 0) 70%)`, // Resplandor de abajo.
    `linear-gradient(100deg, rgba(255, 255, 255, 0) 86%, ${c.cristalReflejo} 92%, rgba(255, 255, 255, 0) 97%)`, // Raya de luz a la derecha (1.6.8).
  ].join(', ');
}

// Desenfoque de lo que hay detrás (solo web y solo con cristal). Se usa SOLO en lo que flota
// encima del contenido (barra de pestañas, cabecera, ventanas): en las tarjetas no hace falta
// porque detrás solo está el aura, que ya es borrosa, y así la app va más fluida.
export function desenfoque(c: Colores, intensidad = 24): Record<string, string> {
  // Sin cristal (sólida) o fuera de la web: nada.
  if (!ES_WEB || c === paletaClaraSolida || c === paletaOscuraSolida) return {};
  // Desenfoque, más color y un punto más de luz (como el cristal líquido de iOS).
  return { backdropFilter: `blur(${intensidad}px) saturate(190%) brightness(1.04)` };
}

// Estilo completo de una superficie de cristal en forma de burbuja (tarjetas, fichas, baldosas...).
export function superficieCristal(c: Colores, altura: 1 | 2 | 3 = 1) {
  // Devolvemos relleno, borde, sombras y reflejos.
  return {
    backgroundColor: c.cristal, // Relleno translúcido.
    borderWidth: 1, // Filo fino...
    borderColor: c.cristalBorde, // ...luminoso.
    boxShadow: sombraCristal(c, altura), // Bordes redondeados y sombras.
    backgroundImage: reflejoCristal(c), // Reflejos.
  } as const;
}

// Burbuja pequeña DENTRO de una tarjeta (recuadros de cifras, plantillas, secciones...):
// igual que una tarjeta pero más fina, con su halo, sus curvas y una sombra corta.
export function relieveInterior(c: Colores) {
  // Devolvemos relleno, borde, sombras y reflejo.
  return {
    backgroundColor: c.cristal, // Cristal (sobre la tarjeta se ve un poco más claro).
    borderWidth: 1, // Filo fino...
    borderColor: c.cristalBorde, // ...luminoso.
    backgroundImage: reflejoCristal(c), // Reflejos.
    boxShadow: [
      `inset 0 1px 0.5px 0 ${c.relieveLuz}`, // Brillo en la curva de arriba.
      `inset 0 8px 10px -9px ${c.relieveLuz}`, // Curva de arriba iluminada.
      `inset 0 0 12px 0 ${c.burbujaBorde}`, // Halo de los bordes.
      `inset 0 -9px 12px -10px ${c.relieveBajo}`, // Curva de abajo en sombra.
      `inset 0 -1.5px 2px -1px ${c.cristalCaustica}`, // Luz en el borde de abajo.
      `0 2px 5px -2px ${c.cantoSombra}`, // Sombra pegada y suave.
      `0 8px 14px -10px ${c.cristalSombra}`, // Sombra corta.
    ].join(', '),
  } as const;
}

// Burbuja TEÑIDA de un color (por ejemplo, las baldosas de ahorro e inversión): igual que
// relieveInterior, pero el relleno, la curva de abajo y la sombra son de ese color. "color" es #RRGGBB.
export function relieveTintado(c: Colores, color: string) {
  // Devolvemos relleno, borde, sombras y reflejo.
  return {
    backgroundColor: color + '14', // Tinte muy suave.
    borderWidth: 1, // Filo fino...
    borderColor: color + '33', // ...teñido.
    backgroundImage: reflejoCristal(c), // Reflejos.
    boxShadow: [
      `inset 0 1px 0.5px 0 ${c.relieveLuz}`, // Brillo en la curva de arriba.
      `inset 0 8px 10px -9px ${c.relieveLuz}`, // Curva de arriba iluminada.
      `inset 0 0 12px 0 ${c.burbujaBorde}`, // Halo de los bordes.
      `inset 0 -9px 12px -9px ${color}45`, // Curva de abajo teñida.
      `inset 0 -1.5px 2px -1px ${c.cristalCaustica}`, // Luz en el borde de abajo.
      `0 2px 5px -2px ${color}45`, // Sombra pegada de su color.
      `0 8px 14px -8px ${color}50`, // Sombra de color.
    ].join(', '),
  } as const;
}

// Hueco HUNDIDO en el cristal (campos de texto, buscador, carriles de las barras, selectores):
// un cuenco de bordes redondeados: sombra difuminada por dentro arriba (el borde de arriba tapa
// la luz), algo de luz que rebota en el fondo de abajo y un labio de luz por fuera.
export function hueco(c: Colores) {
  // Devolvemos relleno, borde y sombras.
  return {
    backgroundColor: c.tarjetaSuave, // Relleno algo más gris que la tarjeta.
    borderWidth: 1, // Borde fino...
    borderColor: c.borde, // ...gris translúcido.
    boxShadow: [
      `inset 0 3px 6px -2px ${c.huecoSombra}`, // Sombra de dentro, arriba (borde curvo).
      `inset 0 1px 2px 0 ${c.huecoSombra}`, // Filo oscuro bajo el borde de arriba.
      `inset 0 -2px 4px -2px ${c.huecoLuz}`, // Luz que rebota abajo, por dentro.
      `0 1px 1px 0 ${c.huecoLuz}`, // Labio de luz por fuera, abajo.
    ].join(', '),
  } as const;
}

// Sombra de una LENTE redonda (gemas de iconos, puntos, botones redondos): una esfera de
// cristal con brillo arriba, halo en el borde, la parte de abajo más oscura y una sombra corta.
// "tinte" es el color de la lente (para teñir su curva y su sombra).
export function sombraLente(c: Colores, tinte: string): string {
  // Capas: brillo arriba, halo, curva de abajo teñida, luz abajo y sombras suaves.
  return [
    `inset 0 1px 1px 0 ${c.relieveLuz}`, // Brillo arriba.
    `inset 0 0 6px 0 ${c.burbujaBorde}`, // Halo del borde (esfera).
    `inset 0 -3px 5px -2px ${tinte}40`, // La esfera se curva y oscurece abajo.
    `inset 0 -1px 1.5px -0.5px ${c.cristalCaustica}`, // Luz en el borde de abajo.
    `0 2px 4px -1px ${tinte}30`, // Sombra pegada teñida.
    `0 4px 8px -3px ${c.cristalSombra}`, // Sombra corta.
  ].join(', ');
}

// BURBUJA DE CRISTAL DE COLOR (1.6.8): el aspecto de los iconos 3D "inflados". Una gota de
// cristal macizo de un color vivo, como un caramelo:
//   - el color va de más claro arriba a la izquierda (donde da la luz) a más profundo abajo
//     a la derecha,
//   - un brillo grande y suave arriba (el reflejo de una ventana sobre la superficie curva),
//   - una raya de luz vertical a la derecha (la luz que atraviesa el cristal y se refracta),
//   - un filo de luz arriba, un halo por dentro de todo el borde y la curva de abajo más oscura,
//   - y una sombra de su color debajo, como si brillara sobre la tarjeta.
// "color" es #RRGGBB. El icono de dentro va en blanco (ver GemaIcono).
export function burbujaColor(color: string, oscuro = false) {
  // Intensidad del brillo de arriba (algo menor en modo oscuro para no deslumbrar).
  const brillo = oscuro ? 0.62 : 0.8;
  // Devolvemos relleno, degradados, borde y sombras.
  return {
    backgroundColor: color, // Color de base (por si no se pintan los degradados).
    backgroundImage: [
      `radial-gradient(70% 46% at 42% 14%, rgba(255, 255, 255, ${brillo}) 0%, rgba(255, 255, 255, 0.2) 60%, rgba(255, 255, 255, 0) 82%)`, // Brillo grande arriba.
      'linear-gradient(105deg, rgba(255, 255, 255, 0) 66%, rgba(255, 255, 255, 0.3) 77%, rgba(255, 255, 255, 0) 86%)', // Raya de luz a la derecha.
      `linear-gradient(150deg, ${sombrear(color, -0.5)} 0%, ${sombrear(color, -0.12)} 40%, ${color} 72%, ${sombrear(color, 0.16)} 100%)`, // Color: claro arriba a la izquierda, profundo abajo a la derecha.
    ].join(', '),
    borderWidth: 1, // Filo del cristal...
    borderColor: 'rgba(255, 255, 255, 0.45)', // ...claro.
    boxShadow: [
      'inset 0 1.5px 1px 0 rgba(255, 255, 255, 0.8)', // Filo de luz en la curva de arriba.
      'inset 0 0 7px 1px rgba(255, 255, 255, 0.32)', // Halo por dentro del borde (está "inflada").
      `inset 0 -3px 6px -1px ${sombrear(color, 0.26)}`, // La curva de abajo, algo más profunda.
      `0 3px 6px -2px ${sombrear(color, 0.3)}`, // Sombra pegada.
      `0 8px 16px -8px ${color}`, // Resplandor de su color.
    ].join(', '),
  } as const;
}

// Reflejo de una lente: un brillo redondo arriba a la izquierda, como en una canica de cristal.
export const REFLEJO_LENTE = 'radial-gradient(75% 55% at 35% 18%, rgba(255, 255, 255, 0.7) 0%, rgba(255, 255, 255, 0) 62%)';

// Degradado de un botón "de gel" con forma de gota: una cúpula de brillo arriba (el reflejo
// curvo de una gota) que se funde sin cortes y la parte de abajo algo más oscura.
export function degradadoGel(color: string, oscuro: boolean): string {
  // Brillo de arriba (más fuerte en claro).
  const brillo = oscuro ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.46)';
  // Sombra de abajo.
  const fondo = oscuro ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.14)';
  // Cúpula de brillo arriba (sin bordes duros), raya de luz a la derecha, más claro arriba a la
  // izquierda y más profundo abajo a la derecha (gota inflada, 1.6.8).
  return [
    `radial-gradient(90% 62% at 45% 0%, ${brillo} 0%, rgba(255, 255, 255, 0.06) 75%, rgba(255, 255, 255, 0) 100%)`, // Cúpula de brillo.
    'linear-gradient(100deg, rgba(255, 255, 255, 0) 78%, rgba(255, 255, 255, 0.22) 87%, rgba(255, 255, 255, 0) 94%)', // Raya de luz a la derecha.
    `linear-gradient(150deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 45%, ${fondo} 100%)`, // Claro arriba a la izquierda, profundo abajo a la derecha.
  ].join(', ');
}

// Relleno de una barra como un TUBO de gel de color: una franja de brillo arriba, más oscuro
// abajo, un filo de luz y un pequeño resplandor de su color (como un tubo de neón de cristal).
export function tuboGel(color: string, oscuro: boolean) {
  // Devolvemos relleno, degradado y sombras.
  return {
    backgroundColor: color, // Color del tubo.
    // Brillo arriba que se funde a media altura y sombra abajo (forma de tubo redondo).
    backgroundImage: `linear-gradient(180deg, rgba(255, 255, 255, ${oscuro ? 0.32 : 0.52}) 0%, rgba(255, 255, 255, 0.12) 40%, rgba(255, 255, 255, 0) 58%, rgba(0, 0, 0, ${oscuro ? 0.26 : 0.18}) 100%)`,
    // Filo de luz arriba, borde oscuro abajo y resplandor de su color.
    boxShadow: `inset 0 1px 0.5px 0 rgba(255, 255, 255, 0.5), inset 0 -1px 1.5px 0 rgba(0, 0, 0, 0.18), 0 1px 5px -1px ${color}`,
  } as const;
}

// Sombra de un botón de gel de color con forma de gota: brillo en la curva de arriba, halo de
// luz en los bordes, la curva de abajo más oscura, la luz que la atraviesa abajo y sombras
// suaves de su color (sin canto plano). "pulsado" = hundido (casi pegado al fondo).
export function sombraGel(color: string, pulsado = false): string {
  // Sombra pegada: el color del botón oscurecido.
  const pegada = sombrear(color, 0.38);
  // Capas, de dentro a fuera.
  return [
    `inset 0 1.5px 0.5px 0 rgba(255, 255, 255, 0.55)`, // Brillo en la curva de arriba.
    `inset 0 0 10px 0 rgba(255, 255, 255, 0.18)`, // Halo de los bordes (gota redondeada).
    `inset 0 -5px 9px -3px rgba(0, 0, 0, ${pulsado ? 0.1 : 0.2})`, // La curva de abajo, en sombra.
    `inset 0 -1.5px 2px -1px rgba(255, 255, 255, 0.35)`, // Luz que atraviesa y sale por abajo.
    `0 ${pulsado ? 1 : 3}px ${pulsado ? 2 : 5}px -1px ${pegada}`, // Sombra pegada (más corta al hundirse).
    pulsado ? `0 3px 8px -4px ${color}` : `0 10px 22px -8px ${color}`, // Sombra de color.
  ].join(', ');
}

// Sombra de una TECLA-burbuja de cristal tintado (botones claros, pastillas elegidas): brillo
// arriba, halo en los bordes, curva de abajo teñida y sombras suaves. "tinte" es #RRGGBB.
// "pulsado" = hundida (la burbuja se aplasta y casi no hace sombra).
export function sombraTecla(c: Colores, tinte: string, pulsado = false): string {
  // Capas, de dentro a fuera.
  return [
    `inset 0 1px 0.5px 0 ${c.relieveLuz}`, // Brillo en la curva de arriba.
    `inset 0 0 8px 0 ${c.burbujaBorde}`, // Halo de los bordes.
    pulsado ? `inset 0 2px 5px -1px ${tinte}40` : `inset 0 -5px 8px -5px ${tinte}50`, // Curva de abajo teñida (o hundida).
    `inset 0 -1px 1.5px -0.5px ${c.cristalCaustica}`, // Luz en el borde de abajo.
    `0 ${pulsado ? 1 : 2}px ${pulsado ? 2 : 5}px -1px ${tinte}35`, // Sombra pegada teñida.
    `0 ${pulsado ? 2 : 6}px ${pulsado ? 4 : 12}px -6px ${c.cristalSombra}`, // Sombra corta.
  ].join(', ');
}

// Brillo de una tecla-burbuja de cristal claro: una cúpula de luz en la parte de arriba que se
// funde sin cortes (como el reflejo en una burbuja) y una raya de luz a la derecha.
export const BRILLO_TECLA = 'radial-gradient(95% 65% at 45% 0%, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.14) 70%, rgba(255, 255, 255, 0) 100%), linear-gradient(100deg, rgba(255, 255, 255, 0) 80%, rgba(255, 255, 255, 0.28) 88%, rgba(255, 255, 255, 0) 95%)';

// Raya de luz vertical cerca del borde derecho de un bloque de color (la luz refractada, 1.6.8).
export const RAYA_BLOQUE = 'linear-gradient(100deg, rgba(255, 255, 255, 0) 84%, rgba(255, 255, 255, 0.16) 91%, rgba(255, 255, 255, 0) 97%)';

// Bloque GRUESO de cristal de color con forma de burbuja (el dinero total, la cabecera de una
// cuenta): reflejo arriba a la izquierda, bordes redondeados con halo de luz, la curva de abajo
// más oscura y una sombra de su color que lo levanta. "color" es #RRGGBB (el más oscuro del bloque).
export function bloqueColor(color: string) {
  // Devolvemos degradados, borde y sombras (el relleno lo pone cada bloque).
  return {
    // Reflejo de la esquina de arriba a la izquierda, cúpula de luz arriba y sombra suave abajo.
    backgroundImage: `${RAYA_BLOQUE}, radial-gradient(120% 95% at 0% 0%, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0) 46%), radial-gradient(90% 38% at 50% 0%, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0) 100%), linear-gradient(180deg, rgba(255, 255, 255, 0) 55%, rgba(0, 0, 0, 0.14) 100%)`,
    borderWidth: 1, // Filo del cristal...
    borderColor: 'rgba(255, 255, 255, 0.24)', // ...claro.
    boxShadow: [
      'inset 0 1.5px 0.5px 0 rgba(255, 255, 255, 0.55)', // Brillo en la curva de arriba.
      'inset 0 14px 20px -16px rgba(255, 255, 255, 0.4)', // Curva de arriba iluminada.
      'inset 0 0 24px 0 rgba(255, 255, 255, 0.13)', // Halo de los bordes (burbuja).
      'inset 0 -22px 30px -22px rgba(0, 0, 0, 0.4)', // Curva de abajo, en sombra.
      'inset 0 -2px 3px -1px rgba(255, 255, 255, 0.24)', // Luz que sale por el borde de abajo.
      `0 4px 8px -2px ${sombrear(color, 0.35)}`, // Sombra pegada y suave.
      `0 26px 46px -20px ${color}`, // Sombra de su color.
    ].join(', '),
  } as const;
}

// Burbuja de cristal blanco ENCIMA de un bloque de color (importes del dinero total, datos
// de una cuenta): brillo arriba, halo en los bordes, curva de abajo y una sombra corta.
export const PASTILLA_SOBRE_COLOR = {
  backgroundColor: 'rgba(255, 255, 255, 0.16)', // Blanco muy transparente.
  backgroundImage: 'radial-gradient(95% 60% at 50% 0%, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 100%)', // Cúpula de luz arriba.
  borderWidth: 1, // Filo...
  borderColor: 'rgba(255, 255, 255, 0.24)', // ...claro.
  boxShadow:
    'inset 0 1px 0.5px 0 rgba(255, 255, 255, 0.45), inset 0 0 10px 0 rgba(255, 255, 255, 0.12), inset 0 -4px 7px -4px rgba(0, 0, 0, 0.2), 0 3px 6px -2px rgba(0, 0, 0, 0.25), 0 8px 14px -8px rgba(0, 0, 0, 0.3)', // Brillo, halo, curva y sombras.
} as const;

// Canica de cristal de color (círculos para elegir un color): reflejo arriba a la izquierda,
// halo en el borde, la parte de abajo más oscura y una sombra corta.
export function canica(c: Colores) {
  // Devolvemos reflejo y sombras (el color lo pone cada círculo).
  return {
    backgroundImage: REFLEJO_LENTE, // Reflejo de canica.
    boxShadow: `inset 0 0 6px 0 rgba(255, 255, 255, 0.25), inset 0 -3px 5px 0 rgba(0, 0, 0, 0.22), 0 3px 6px -2px ${c.cristalSombra}`, // Halo, curva de abajo y sombra.
  } as const;
}

// Fondo de la app con las manchas de luz (aura) que se ven a través del cristal (formato CSS).
export function fondoAura(c: Colores): string {
  // Cuatro manchas difusas en las esquinas y una quinta, muy suave, en el centro (da más vida al cristal).
  return [
    `radial-gradient(70% 45% at 0% 0%, ${c.aura1} 0%, rgba(0, 0, 0, 0) 70%)`, // Arriba a la izquierda.
    `radial-gradient(60% 40% at 100% 18%, ${c.aura2} 0%, rgba(0, 0, 0, 0) 70%)`, // Arriba a la derecha.
    `radial-gradient(65% 45% at 100% 88%, ${c.aura3} 0%, rgba(0, 0, 0, 0) 70%)`, // Abajo a la derecha.
    `radial-gradient(60% 40% at 0% 100%, ${c.aura4} 0%, rgba(0, 0, 0, 0) 70%)`, // Abajo a la izquierda.
    `radial-gradient(55% 30% at 35% 55%, ${c.aura2} 0%, rgba(0, 0, 0, 0) 70%)`, // Centro, muy difusa.
  ].join(', ');
}

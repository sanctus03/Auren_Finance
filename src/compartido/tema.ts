// =============================================================================
// TEMA VISUAL (MODO CLARO Y MODO OSCURO)
// -----------------------------------------------------------------------------
// Aquí se definen los colores, espacios, bordes y tamaños de letra de toda la
// aplicación. Hay DOS paletas de colores con los mismos nombres: una para el
// modo claro y otra para el modo oscuro. Cada pantalla pide los colores con el
// hook useTema() y así cambia sola cuando el usuario cambia el modo en
// Configuración.
//
// Desde la 1.7.6 el diseño es más sencillo y más «Apple» (ver docs/diseno/README.md):
//   - El contenido va en tarjetas de MATERIAL (casi opacas, con sombras reales de
//     contacto y ambiente y un filo de luz de medio píxel arriba): material() y elevacion().
//   - El cristal de verdad (desenfoque del fondo) es SOLO para lo que flota: barra de
//     pestañas, cabecera, hojas y botón flotante: vidrio().
//   - Los iconos van en azulejos redondeados como los de Ajustes de un móvil: azulejo().
//   - Los campos y carriles son un relleno gris sin sombras hundidas: relleno.
//   - Los botones y chips secundarios son un tinte del color: tinte().
// - Las sombras de color de los botones y tarjetas de color (sombraDeColor) son negras en modo
//   oscuro con solo un toque tenue de color (en negro, una sombra verde parece un halo).
//
// Si el usuario elige "Transparencia: sólida" en Ajustes, se usan las versiones SÓLIDAS
// de las paletas (mismos nombres, superficies opacas y sin desenfoque).
//
// Cómo se usa en un componente:
//   const { colores, texto } = useTema();      // Colores y estilos de texto del modo actual.
//   const estilos = useEstilos();              // Estilos del componente (ver crearEstilos).
// =============================================================================

// StyleSheet crea estilos; Platform distingue la web.
import { Platform, StyleSheet, type ViewStyle } from 'react-native';

// Almacén de datos: ahí se guarda la apariencia elegida por el usuario.
import { useAlmacen } from '@/datos/almacen';
// Preferencia de transparencia (cristal o sólida).
import { useEfectos } from './efectos/efectos';
// Modo claro u oscuro del móvil. No se usa useColorScheme: en la web no relee el valor al volver a una pestaña oculta.
import { useModoSistema } from './modoSistema';
// Oscurecedor de colores (está con la geometría de los quesitos, que también lo usa).
import { sombrear } from './componentes/geometria3d';

// -----------------------------------------------------------------------------
// Paletas de colores
// -----------------------------------------------------------------------------
// Lista de todos los colores que usa la app. Las dos paletas tienen estos nombres.
export interface Colores {
  fondo: string; // Fondo de todas las pantallas (debajo del aura).
  tarjeta: string; // Superficie sólida (también la que usa el modo «sin transparencias»).
  material: string; // Fondo de las tarjetas: casi opaco, deja pasar un poco el aura.
  elevada: string; // Lo que va encima de una tarjeta (pastilla elegida, hojas, interruptores).
  texto: string; // Color principal del texto.
  textoSecundario: string; // Texto menos importante: etiquetas, ayudas.
  separador: string; // Líneas finas entre filas.
  relleno: string; // Campos, carriles de barras y controles segmentados (gris translúcido).
  primario: string; // Color de la marca: botones, pestaña activa, enlaces.
  primarioSuave: string; // Versión suave del color principal para fondos.
  sobrePrimario: string; // Color del texto que va encima de un fondo de color principal.
  ingreso: string; // Verde para el dinero que entra.
  ingresoSuave: string; // Verde muy suave para fondos.
  gasto: string; // Rojo para el dinero que sale.
  gastoSuave: string; // Rojo muy suave para fondos de avisos graves.
  aviso: string; // Naranja para avisos (vas justo de presupuesto).
  ahorro: string; // Azul de la parte de ahorro del reparto.
  inversion: string; // Morado de la parte de inversión del reparto.
  presupuestoGasto: string; // Ámbar de la parte de gasto del reparto.
  blanco: string; // Blanco puro (texto sobre bloques de color).
  degradadoInicio: string; // Color de arriba a la izquierda del bloque del dinero total.
  degradadoFin: string; // Color de abajo a la derecha del bloque del dinero total.
  sombra: string; // Color base de las sombras.
  // ----- Luz y sombra (1.7.6) -----
  sombraContacto: string; // Sombra corta pegada a la superficie.
  sombraAmbiente: string; // Sombra amplia y difusa que la despega del fondo.
  filoLuz: string; // Filo de luz de medio píxel por arriba (la luz que pega en el canto).
  contorno: string; // Contorno de medio píxel que separa una superficie del fondo.
  vidrio: string; // Relleno del cristal fino (barra de pestañas, cabecera).
  vidrioGrueso: string; // Relleno del cristal grueso (hojas que suben).
  vidrioFilo: string; // Filo de luz del cristal.
  velo: string; // Fondo oscurecido detrás de las hojas que suben.
  aura1: string; // Luz de arriba a la izquierda (verde de la marca).
  aura2: string; // Luz de arriba a la derecha (azul).
  // ----- Nombres de siempre -----
  borde: string; // Líneas y bordes (algo más marcadas que el separador).
}

// Paleta del MODO CLARO: fondo gris muy claro, tarjetas blancas y texto casi negro.
export const paletaClara: Colores = {
  fondo: '#F2F2F7', // Gris muy claro (el de los Ajustes del iPhone).
  tarjeta: '#FFFFFF', // Blanco.
  material: 'rgba(255, 255, 255, 0.80)', // Blanco casi opaco.
  elevada: '#FFFFFF', // Blanco.
  texto: '#1D1D1F', // Casi negro.
  textoSecundario: '#6E6E73', // Gris (5:1 sobre blanco).
  separador: 'rgba(60, 60, 67, 0.14)', // Línea fina gris.
  relleno: 'rgba(118, 118, 128, 0.12)', // Gris translúcido para campos y carriles.
  primario: '#0E7C66', // Verde azulado de la marca.
  primarioSuave: '#E2F3EF', // Verde azulado muy claro.
  sobrePrimario: '#FFFFFF', // Texto blanco sobre el verde.
  ingreso: '#15803D', // Verde.
  ingresoSuave: '#E6F5EA', // Verde muy claro.
  gasto: '#DC2626', // Rojo.
  gastoSuave: '#FDECEC', // Rojo muy claro.
  aviso: '#B45309', // Ámbar oscuro: se lee bien como texto (4,6:1).
  ahorro: '#2563EB', // Azul.
  inversion: '#7C3AED', // Morado.
  presupuestoGasto: '#F59E0B', // Ámbar.
  blanco: '#FFFFFF', // Blanco.
  degradadoInicio: '#109A7E', // Verde azulado claro.
  degradadoFin: '#0A5A55', // Verde azulado oscuro.
  sombra: '#000000', // Negro (se usa con poca opacidad).
  sombraContacto: 'rgba(0, 0, 0, 0.05)', // Sombra corta.
  sombraAmbiente: 'rgba(0, 0, 0, 0.10)', // Sombra amplia.
  filoLuz: 'rgba(255, 255, 255, 0.75)', // Filo blanco.
  contorno: 'rgba(0, 0, 0, 0.05)', // Contorno casi invisible.
  vidrio: 'rgba(255, 255, 255, 0.72)', // Cristal fino.
  vidrioGrueso: 'rgba(255, 255, 255, 0.82)', // Cristal grueso.
  vidrioFilo: 'rgba(255, 255, 255, 0.85)', // Filo de luz del cristal.
  velo: 'rgba(0, 0, 0, 0.28)', // Oscurece lo de detrás de las hojas.
  aura1: 'rgba(52, 199, 163, 0.26)', // Verde de la marca, muy suave.
  aura2: 'rgba(96, 165, 250, 0.22)', // Azul, muy suave.
  borde: 'rgba(60, 60, 67, 0.18)', // Línea algo más marcada.
};

// Paleta del MODO OSCURO: fondo casi negro, tarjetas gris grafito y texto claro. Los colores de
// marca son algo más claros para que se lean bien sobre el fondo oscuro.
export const paletaOscura: Colores = {
  fondo: '#000000', // Negro.
  tarjeta: '#1C1C1E', // Gris grafito.
  material: 'rgba(28, 28, 30, 0.80)', // Grafito casi opaco.
  elevada: '#2C2C2E', // Grafito algo más claro.
  texto: '#F5F5F7', // Blanco roto.
  textoSecundario: '#98989D', // Gris claro.
  separador: 'rgba(255, 255, 255, 0.10)', // Línea fina clara.
  relleno: 'rgba(118, 118, 128, 0.24)', // Gris translúcido para campos y carriles.
  primario: '#34C3A3', // Verde azulado luminoso.
  primarioSuave: '#12302B', // Verde azulado muy oscuro.
  sobrePrimario: '#04231C', // Texto casi negro sobre el verde luminoso (se lee mejor que el blanco).
  ingreso: '#4ADE80', // Verde claro.
  ingresoSuave: '#11291B', // Verde muy oscuro.
  gasto: '#F87171', // Rojo claro.
  gastoSuave: '#2E1518', // Rojo muy oscuro.
  aviso: '#FBBF24', // Ámbar claro.
  ahorro: '#60A5FA', // Azul claro.
  inversion: '#A78BFA', // Morado claro.
  presupuestoGasto: '#FBBF24', // Ámbar claro.
  blanco: '#FFFFFF', // Blanco.
  degradadoInicio: '#11735F', // Verde azulado.
  degradadoFin: '#0A3B3A', // Verde azulado muy oscuro.
  sombra: '#000000', // Negro.
  sombraContacto: 'rgba(0, 0, 0, 0.50)', // Sombra corta.
  sombraAmbiente: 'rgba(0, 0, 0, 0.70)', // Sombra amplia.
  filoLuz: 'rgba(255, 255, 255, 0.10)', // Filo tenue.
  contorno: 'rgba(255, 255, 255, 0.06)', // Contorno tenue.
  vidrio: 'rgba(28, 28, 30, 0.72)', // Cristal fino (más opaco para que no se lea lo de detrás).
  vidrioGrueso: 'rgba(28, 28, 30, 0.80)', // Cristal grueso (como el fino pero algo más opaco).
  vidrioFilo: 'rgba(255, 255, 255, 0.16)', // Filo de luz del cristal.
  velo: 'rgba(0, 0, 0, 0.5)', // Oscurece lo de detrás de las hojas.
  aura1: 'rgba(16, 185, 150, 0.20)', // Verde de la marca, muy tenue.
  aura2: 'rgba(37, 99, 235, 0.20)', // Azul, muy tenue.
  borde: 'rgba(255, 255, 255, 0.14)', // Línea algo más marcada.
};

// Versión SÓLIDA de una paleta (opción "Transparencia: sólida"): el material y el cristal pasan a ser
// opacos y el fondo es liso (sin luces). Se lee mejor y gasta menos. "huecos" es el color opaco de los
// campos y "bordes" el de las líneas.
function paletaSolida(p: Colores, huecos: string, bordes: string): Colores {
  // Copiamos la paleta y cambiamos solo lo translúcido.
  return {
    ...p, // Resto de colores igual.
    material: p.tarjeta, // Tarjetas opacas.
    vidrio: p.elevada, // Lo que flota, opaco.
    vidrioGrueso: p.elevada, // Hojas opacas.
    relleno: huecos, // Campos opacos.
    separador: bordes, // Líneas opacas.
    borde: bordes, // Líneas opacas.
    aura1: 'rgba(0, 0, 0, 0)', // Sin luces.
    aura2: 'rgba(0, 0, 0, 0)', // Sin luces.
  };
}

// Paleta clara sólida.
export const paletaClaraSolida: Colores = paletaSolida(paletaClara, '#EEEEF0', '#E3E3E8');
// Paleta oscura sólida.
export const paletaOscuraSolida: Colores = paletaSolida(paletaOscura, '#323235', '#38383A');

// ¿Es una de las dos paletas oscuras? (para las sombras, que en oscuro son más profundas).
export function esPaletaOscura(c: Colores): boolean {
  // Comparamos con las dos versiones de la paleta oscura.
  return c === paletaOscura || c === paletaOscuraSolida;
}

// ¿Es una de las dos paletas sólidas? (sin desenfoque ni transparencias).
function esPaletaSolida(c: Colores): boolean {
  // Comparamos con las dos versiones sólidas.
  return c === paletaClaraSolida || c === paletaOscuraSolida;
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

// Radios de las esquinas redondeadas. Lo que va dentro de una tarjeta tiene esquinas más pequeñas
// que la tarjeta para que los bordes «encajen» (redondeo concéntrico).
export const radio = {
  s: 12, // Campos, controles segmentados, celdas.
  m: 18, // Superficies dentro de una tarjeta y botones de acción rápida.
  l: 26, // Tarjetas.
  xl: 32, // Tarjeta del dinero total y hojas que suben.
  total: 999, // Círculo o "píldora" completa.
} as const;

// Tamaños de letra.
export const tipografia = {
  enorme: 34, // Cifras destacadas y títulos grandes de pantalla.
  titulo: 22, // Títulos de sección.
  subtitulo: 17, // Subtítulos y títulos de tarjeta.
  normal: 15, // Texto normal.
  campo: 16, // Lo que se escribe en los campos: con menos de 16, el iPhone amplía la página al tocar un campo.
  pequeno: 13, // Texto pequeño: notas y etiquetas.
  diminuto: 11, // Texto muy pequeño: ejes de los gráficos.
} as const;

// Fuente de las cifras de dinero: la versión REDONDEADA del sistema (SF Pro Rounded en iPhone y Safari).
// En la web se pide por su nombre genérico con alternativas; en iOS, «ui-rounded» (lo entiende React Native);
// en Android se deja la del sistema.
export const fuenteCifras: string | undefined = Platform.select({
  web: 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', // Redondeada con alternativas.
  ios: 'ui-rounded', // Fuente redondeada del sistema.
  default: undefined, // Android: la del sistema.
});

// Curvas de movimiento (la web las usa en transiciones CSS).
export const curvas = {
  ios: 'cubic-bezier(0.32, 0.72, 0, 1)', // La de las hojas y pestañas de iOS: arranca rápido y frena muy suave.
  salida: 'cubic-bezier(0.22, 1, 0.36, 1)', // Entradas: llega y se asienta.
  muelle: 'cubic-bezier(0.25, 1.25, 0.5, 1)', // Vuelta de un pulsado: un muelle corto, sin rebote exagerado.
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
    // Título grande de una pantalla (34, con el espaciado cerrado como los títulos grandes de iOS).
    tituloGrande: { fontSize: tipografia.enorme, fontWeight: '700', color: c.texto, letterSpacing: -0.8 },
    // Título de una sección.
    titulo: { fontSize: tipografia.titulo, fontWeight: '700', color: c.texto, letterSpacing: -0.4 },
    // Subtítulo o título de una tarjeta (17 seminegrita).
    subtitulo: { fontSize: tipografia.subtitulo, fontWeight: '600', color: c.texto, letterSpacing: -0.2 },
    // Texto normal.
    normal: { fontSize: tipografia.normal, color: c.texto },
    // Texto secundario, más pequeño y en gris.
    secundario: { fontSize: tipografia.pequeno, color: c.textoSecundario, lineHeight: 18 },
    // Cifra grande de dinero: fuente redondeada, números de ancho fijo y espaciado algo cerrado.
    cifra: { fontSize: tipografia.enorme, fontWeight: '700', color: c.texto, letterSpacing: -0.8, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] },
    // Cifra de dinero de tamaño normal (importes en listas): redondeada y de ancho fijo.
    dinero: { fontSize: tipografia.normal, fontWeight: '600', color: c.texto, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] },
    // Encabezado de sección fuera de las tarjetas (pequeño, en mayúsculas y gris).
    seccion: { fontSize: 12, fontWeight: '600', color: c.textoSecundario, letterSpacing: 0.6, textTransform: 'uppercase' },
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
  // Modo del móvil (o del navegador): 'light' o 'dark'.
  const modoSistema = useModoSistema();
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


// -----------------------------------------------------------------------------
// Materiales: tarjeta, cristal, azulejo, tinte y barra (1.7.6)
// -----------------------------------------------------------------------------
// ¿Estamos en la web? (allí se puede desenfocar lo que hay detrás de una superficie).
const ES_WEB = Platform.OS === 'web';

// ELEVACIÓN: todas las sombras de la app salen de aquí, para que la luz venga siempre de arriba.
// Cada superficie lleva un filo de luz de medio píxel arriba, un contorno de medio píxel, una sombra de
// contacto corta y una sombra ambiental amplia y difusa.
//   nivel 0: solo el contorno (lo que va pegado al fondo).
//   nivel 1: tarjeta.
//   nivel 2: destacado (dinero total, botón flotante, barra de pestañas).
//   nivel 3: hoja que sube (sombra hacia arriba).
// "pulsado" acorta la sombra (la superficie se acerca al fondo). Las listas de capas de «normal» y
// «pulsado» tienen las mismas capas para que el navegador pueda animar de una a otra.
export function elevacion(c: Colores, nivel: 0 | 1 | 2 | 3, pulsado = false): string {
  // ¿Modo oscuro? (las sombras y la luz son distintas).
  const oscuro = esPaletaOscura(c);
  // Nivel 0: solo el contorno.
  if (nivel === 0) return `0 0 0 0.5px ${c.contorno}`;
  // Nivel 3: la hoja que sube proyecta su sombra hacia arriba.
  if (nivel === 3) {
    // Oscuro: filo de luz y sombra grande hacia arriba.
    if (oscuro) return `inset 0 0.5px 0 rgba(255, 255, 255, 0.14), 0 -2px 6px rgba(0, 0, 0, 0.4), 0 -14px 48px -8px rgba(0, 0, 0, 0.7)`;
    // Claro: contorno, sombra de contacto y sombra amplia hacia arriba.
    return `inset 0 0.5px 0 rgba(255, 255, 255, 0.9), 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 -2px 6px rgba(0, 0, 0, 0.04), 0 -14px 40px -8px rgba(0, 0, 0, 0.16)`;
  }
  // Modo oscuro: sin luz que se vea en la sombra, pero muy profunda.
  if (oscuro) {
    // Nivel 1 (tarjeta).
    if (nivel === 1) {
      return pulsado
        ? 'inset 0 0.5px 0 rgba(255, 255, 255, 0.10), inset 0 0 0 0.5px rgba(255, 255, 255, 0.06), 0 1px 1px rgba(0, 0, 0, 0.5), 0 6px 14px -8px rgba(0, 0, 0, 0.6)' // Más corta.
        : 'inset 0 0.5px 0 rgba(255, 255, 255, 0.10), inset 0 0 0 0.5px rgba(255, 255, 255, 0.06), 0 1px 2px rgba(0, 0, 0, 0.5), 0 14px 32px -14px rgba(0, 0, 0, 0.7)'; // En reposo.
    }
    // Nivel 2 (destacado).
    return pulsado
      ? 'inset 0 0.5px 0 rgba(255, 255, 255, 0.12), inset 0 0 0 0.5px rgba(255, 255, 255, 0.07), 0 1px 2px rgba(0, 0, 0, 0.5), 0 10px 22px -12px rgba(0, 0, 0, 0.7)' // Más corta.
      : 'inset 0 0.5px 0 rgba(255, 255, 255, 0.12), inset 0 0 0 0.5px rgba(255, 255, 255, 0.07), 0 2px 4px rgba(0, 0, 0, 0.5), 0 24px 48px -16px rgba(0, 0, 0, 0.8)'; // En reposo.
  }
  // Modo claro, nivel 1 (tarjeta).
  if (nivel === 1) {
    return pulsado
      ? 'inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 0 0 0.5px rgba(0, 0, 0, 0.05), 0 1px 1px rgba(0, 0, 0, 0.05), 0 3px 8px -4px rgba(0, 0, 0, 0.08), 0 8px 16px -10px rgba(0, 0, 0, 0.08)' // Más corta.
      : 'inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 0 0 0.5px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.05), 0 6px 16px -6px rgba(0, 0, 0, 0.08), 0 20px 40px -20px rgba(0, 0, 0, 0.12)'; // En reposo.
  }
  // Modo claro, nivel 2 (destacado).
  return pulsado
    ? 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.06), 0 6px 12px -6px rgba(0, 0, 0, 0.10), 0 16px 28px -16px rgba(0, 0, 0, 0.14)' // Más corta.
    : 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 2px 4px rgba(0, 0, 0, 0.06), 0 12px 24px -8px rgba(0, 0, 0, 0.12), 0 32px 56px -24px rgba(0, 0, 0, 0.20)'; // En reposo.
}

// MATERIAL: el estilo de una tarjeta (relleno casi opaco y sombras reales). Sin desenfoque: detrás solo hay
// el aura, que ya es borrosa, y así la app va más fluida.
export function material(c: Colores, nivel: 1 | 2 = 1) {
  // Devolvemos relleno y sombras (las esquinas las pone cada tarjeta).
  return {
    backgroundColor: c.material, // Relleno casi opaco.
    boxShadow: elevacion(c, nivel), // Filo de luz, contorno y sombras.
  } as const;
}

// Desenfoque de lo que hay detrás (solo web y solo con cristal). Se usa SOLO en lo que flota
// encima del contenido (barra de pestañas, cabecera, hojas): en las tarjetas no hace falta.
export function desenfoque(c: Colores, intensidad = 24): Record<string, string> {
  // Sin cristal (sólida) o fuera de la web: nada.
  if (!ES_WEB || esPaletaSolida(c)) return {};
  // Desenfoque y más color (como el cristal de iOS).
  return { backdropFilter: `blur(${intensidad}px) saturate(180%)` };
}

// VIDRIO: cristal de verdad para lo que flota (barra de pestañas, cabecera, hojas, botón flotante): relleno
// translúcido, desenfoque del fondo (solo web y con cristal), filo de luz de medio píxel arriba, contorno de
// medio píxel y una sombra suave. "grosor" fino (relleno al 72 %) o grueso (algo más opaco); los dos con 30 px de desenfoque.
export function vidrio(c: Colores, grosor: 'fino' | 'grueso' = 'fino'): ViewStyle {
  // Capas de la sombra: filo de luz, contorno y sombra suave que lo despega.
  const sombras = [
    `inset 0 0.5px 0 ${c.vidrioFilo}`, // Filo de luz arriba.
    `0 0 0 0.5px ${c.contorno}`, // Contorno de medio píxel.
    `0 1px 2px ${c.sombraContacto}`, // Sombra de contacto.
    `0 10px 30px -10px ${c.sombraAmbiente}`, // Sombra suave y amplia.
  ].join(', ');
  // Devolvemos relleno, desenfoque (si toca) y sombras.
  return {
    backgroundColor: grosor === 'fino' ? c.vidrio : c.vidrioGrueso, // Relleno translúcido (opaco en «sólida»).
    boxShadow: sombras, // Luz y sombras.
    ...(desenfoque(c, 30) as ViewStyle), // Desenfoque fuerte del fondo (30 px y más color), también en el fino.
  } as ViewStyle;
}

// AZULEJO de icono (como los de Ajustes de un móvil): cuadrado redondeado de color con un degradado muy
// ligero (algo más claro arriba) y una sombra pequeñita. Sin brillos. "lado" es el tamaño en píxeles.
export function azulejo(color: string, lado: number): ViewStyle {
  // Devolvemos color, degradado, esquinas y sombra.
  return {
    backgroundColor: color, // Color liso de base.
    backgroundImage: `linear-gradient(180deg, ${sombrear(color, -0.14)} 0%, ${color} 100%)`, // Un punto más claro arriba.
    borderRadius: Math.round(lado * 0.27), // Esquinas del 27 % del lado.
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.12), inset 0 0.5px 0 rgba(255, 255, 255, 0.3)', // Sombra pequeña y filo de luz.
  } as ViewStyle;
}

// TINTE: relleno de un color al 12 % (20 % en oscuro) para botones secundarios, chips y avisos.
// "color" es #RRGGBB.
export function tinte(color: string, oscuro: boolean) {
  // Devolvemos el relleno teñido (los dos últimos dígitos son la transparencia).
  return { backgroundColor: color + (oscuro ? '33' : '1F') } as const;
}

// RELLENO DE BARRA de progreso: color liso con un degradado muy ligero (más claro arriba). Sin resplandor.
// "color" es #RRGGBB.
export function rellenoBarra(color: string): ViewStyle {
  // Devolvemos color y degradado.
  return {
    backgroundColor: color, // Color liso.
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0) 100%)', // Un punto más claro arriba.
  } as ViewStyle;
}

// -----------------------------------------------------------------------------
// Fondo con el aura
// -----------------------------------------------------------------------------
// Fondo de la app: solo dos luces muy suaves arriba (verde de la marca a la izquierda y azul a la derecha)
// que se funden con el fondo liso antes de la mitad de la pantalla (formato CSS).
export function fondoAura(c: Colores): string {
  // Dos manchas elípticas pegadas al borde de arriba.
  return [
    `radial-gradient(520px 360px at 6% -60px, ${c.aura1} 0%, rgba(0, 0, 0, 0) 100%)`, // Arriba a la izquierda.
    `radial-gradient(480px 340px at 96% -50px, ${c.aura2} 0%, rgba(0, 0, 0, 0) 100%)`, // Arriba a la derecha.
  ].join(', ');
}

// SOMBRA DE COLOR: sombra suave de un color (botones principales, tarjetas de color, botón «+»).
// "y" es el desplazamiento hacia abajo, "difuminado" el desenfoque, "dispersion" el recorte (negativo = más
// pequeña que la caja) y "alfa" la opacidad del color (dos dígitos hexadecimales). En modo claro es una sola
// sombra del color. En oscuro, sobre negro, una sombra de color parece un halo: se usa una sombra negra de
// ambiente y solo un toque tenue del color (opacidad 0,2 como mucho) más pequeño.
export function sombraDeColor(c: Colores, color: string, y: number, difuminado: number, dispersion: number, alfa = '66'): string {
  // Claro: una sola sombra del color.
  if (!esPaletaOscura(c)) return `0 ${y}px ${difuminado}px ${dispersion}px ${color}${alfa}`;
  // Oscuro: sombra negra de ambiente y un toque tenue del color (más corto).
  return `0 ${y}px ${difuminado}px ${dispersion}px ${c.sombraAmbiente}, 0 ${Math.round(y / 2)}px ${Math.round(difuminado / 2)}px ${Math.round(dispersion / 2)}px ${color}${ALFA_COLOR_OSCURO}`;
}

// Opacidad (0,2 en hexadecimal) del toque de color de las sombras en modo oscuro.
const ALFA_COLOR_OSCURO = '33';

// TRANSPARENCIA EN HEXADECIMAL: convierte una opacidad de 0 a 1 en dos cifras hexadecimales (0,55 → '8C').
export function hexAlfa(opacidad: number): string {
  // Se limita a 0-1, se pasa a 0-255 y se escribe en hexadecimal de dos cifras.
  return Math.round(Math.max(0, Math.min(1, opacidad)) * 255)
    .toString(16)
    .toUpperCase()
    .padStart(2, '0');
}

// ALFA: añade transparencia a un color '#RRGGBB' (opacidad de 0 a 1). Evita escribir a mano `${color}8C`.
export function alfa(color: string, opacidad: number): string {
  // Color con sus dos cifras de transparencia al final.
  return `${color}${hexAlfa(opacidad)}`;
}

// BLANCO TRANSLÚCIDO: blanco con la opacidad dada, para fondos y textos sobre bloques de color.
export function blancoTranslucido(opacidad: number): string {
  // Blanco en formato rgba.
  return `rgba(255, 255, 255, ${opacidad})`;
}

// Opciones de una tarjeta de color (las dos tarjetas «de pago» de la app: Dinero total y detalle de cuenta).
export interface OpcionesTarjetaDeColor {
  color: string; // Color liso de respaldo (el de la cuenta, o el final del degradado de la marca).
  degradado?: string; // Capas de fondo propias en CSS (se dibujan debajo del reflejo de arriba).
  colorSombra?: string; // Color de la sombra grande (por defecto, el del fondo).
  reflejo: number; // Opacidad (0-1) del reflejo blanco del 40 % de arriba.
  contacto: string; // Capas de contacto y canto entre el filo de luz y la sombra de color (CSS).
  sombra: { y: number; difuminado: number; dispersion: number; alfa: string }; // La sombra de color (ver sombraDeColor).
}

// Sombra de una tarjeta de color: filo de luz arriba, capas de contacto y sombra suave del color (en oscuro, negra con un toque tenue).
export function sombraTarjetaDeColor(c: Colores, o: Pick<OpcionesTarjetaDeColor, 'color' | 'colorSombra' | 'contacto' | 'sombra'>): string {
  // Capa 1: filo de luz; capa 2: contacto; capa 3: sombra del color.
  return `inset 0 1px 0 rgba(255, 255, 255, 0.30), ${o.contacto}, ${sombraDeColor(c, o.colorSombra ?? o.color, o.sombra.y, o.sombra.difuminado, o.sombra.dispersion, o.sombra.alfa)}`;
}

// TARJETA DE COLOR: estilo de la «tarjeta de pago» (fondo de color con reflejo suave en el 40 % de arriba,
// filo de luz, esquinas grandes y sombra de su color). El tamaño interior (padding, gap) lo pone cada pantalla.
export function tarjetaDeColor(c: Colores, o: OpcionesTarjetaDeColor): ViewStyle {
  // Reflejo: velo blanco que se desvanece en el 40 % de arriba (queda encima de las demás capas).
  const reflejo = `linear-gradient(180deg, ${blancoTranslucido(o.reflejo)} 0%, rgba(255, 255, 255, 0) 40%)`;
  // Devolvemos fondo, sombra y forma.
  return {
    backgroundColor: o.color, // Color liso de respaldo.
    backgroundImage: o.degradado ? `${reflejo}, ${o.degradado}` : reflejo, // Reflejo arriba y, debajo, las capas propias.
    boxShadow: sombraTarjetaDeColor(c, o), // Filo de luz, contacto y sombra de color.
    borderRadius: radio.xl, // Esquinas grandes de tarjeta destacada.
    overflow: 'hidden', // Recorta el reflejo a las esquinas.
  } as ViewStyle;
}

// CÍRCULO TRANSLÚCIDO detrás de un icono sobre una tarjeta de color ("lado" en píxeles; "opacidad" del blanco).
export function circuloTranslucido(lado: number, opacidad: number): ViewStyle {
  // Devolvemos el círculo con el icono centrado.
  return {
    width: lado, // Ancho.
    height: lado, // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: blancoTranslucido(opacidad), // Blanco translúcido.
    alignItems: 'center', // Icono centrado en horizontal.
    justifyContent: 'center', // Y en vertical.
  };
}

// CÁPSULA TRANSLÚCIDA (icono y texto en fila) sobre una tarjeta de color; el relleno lo pone cada una.
export function capsulaTranslucida(opacidad: number): ViewStyle {
  // Devolvemos la cápsula.
  return {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    borderRadius: radio.total, // Forma de cápsula.
    backgroundColor: blancoTranslucido(opacidad), // Blanco translúcido.
  };
}

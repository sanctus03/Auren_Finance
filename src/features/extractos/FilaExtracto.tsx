// =============================================================================
// FILA DE UN MOVIMIENTO DEL EXTRACTO (PANTALLA DE REVISIÓN)
// -----------------------------------------------------------------------------
// Muestra un movimiento encontrado en el PDF con una casilla para elegir si se
// añade o no. Debajo del concepto se indica qué pasa con él: si ya estaba
// apuntado, si es el cobro o pago de un fijo o si conviene revisar si es un
// gasto o un ingreso. Al tocar la fila se abre un pequeño editor para cambiar
// el tipo y la categoría.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, ScrollView, Text, View } from 'react-native';

// Componentes compartidos.
import { Icono } from '@/compartido/componentes/Icono';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
// Fecha corta ("3 nov 2026").
import { fechaCorta } from '@/compartido/fechas';
// Tema visual.
import { BRILLO_TECLA, crearEstilos, espacio, hueco, radio, sombraGel, sombraTecla, tipografia, useTema } from '@/compartido/tema';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Categorías de gastos e ingresos.
import { buscarCategoria, categoriasDeTipo } from '@/features/movimientos/categorias';
// Tipo de movimiento.
import type { TipoMovimiento } from '@/features/movimientos/tipos';
// Resultado de la comparación y limpieza del concepto.
import { limpiarConcepto, type Coincidencia } from './comparar';
// Tipo del movimiento encontrado.
import type { MovimientoExtracto } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';

// Propiedades de la fila.
interface Props {
  fila: MovimientoExtracto; // Movimiento del extracto (con los cambios del usuario).
  coincidencia: Coincidencia; // Qué pasa con él (nuevo, duplicado, fijo o traspaso).
  nombreFijo: string | null; // Nombre del fijo enlazado (si lo hay).
  incluida: boolean; // Si se va a añadir.
  abierta: boolean; // Si el editor está abierto.
  onIncluir: () => void; // Marca o desmarca la casilla.
  onAbrir: () => void; // Abre o cierra el editor.
  onTipo: (tipo: TipoMovimiento) => void; // Cambia gasto/ingreso.
  onCategoria: (categoriaId: string) => void; // Cambia la categoría.
}

// Componente de la fila.
export function FilaExtracto({ fila, coincidencia, nombreFijo, incluida, abierta, onIncluir, onAbrir, onTipo, onCategoria }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Datos de la categoría propuesta.
  const categoria = buscarCategoria(fila.categoriaId);
  // ¿Es un gasto?
  const esGasto = fila.tipo === 'gasto';

  // Texto y color de la explicación bajo el concepto.
  const explicacion =
    coincidencia.estado === 'duplicado'
      ? { texto: t('Ya está en la app'), color: colores.textoSecundario } // Ya apuntado.
      : coincidencia.estado === 'traspaso'
        ? { texto: t('Traspaso entre tus cuentas: no es un {0}', esGasto ? t('gasto') : t('ingreso')), color: colores.textoSecundario } // Traspaso.
        : coincidencia.estado === 'fijo'
          ? { texto: `${nombreFijo ?? t('Fijo')} · ${esGasto ? t('gasto fijo') : t('ingreso mensual')}`, color: colores.primario } // Fijo enlazado.
          : !fila.signoSeguro
            ? { texto: t('{0} · ¿seguro que es un {1}?', categoria.nombre, esGasto ? t('gasto') : t('ingreso')), color: colores.aviso } // Dudoso.
            : { texto: categoria.nombre, color: colores.textoSecundario }; // Nuevo normal.

  // Dibujamos la fila.
  return (
    <View style={[estilos.contenedor, abierta && estilos.contenedorAbierto]}>
      {/* Fila principal. */}
      <View style={[estilos.fila, !incluida && estilos.apagada]}>
        {/* Casilla para incluir o no el movimiento. */}
        <Pressable
          onPress={onIncluir} // Marca o desmarca.
          hitSlop={8} // Zona de toque algo mayor.
          accessibilityRole="checkbox" // Es una casilla.
          aria-checked={incluida} // Marcada o no.
          accessibilityLabel={incluida ? t('No añadir este movimiento') : t('Añadir este movimiento')} // Lectura.
          style={[estilos.casilla, incluida && { backgroundColor: colores.primario, borderColor: colores.primario, boxShadow: sombraGel(colores.primario) }]}
        >
          {/* Marca de "sí" cuando está incluida. */}
          {incluida ? <Icono nombre="checkmark" tamano={16} color={colores.sobrePrimario} /> : null}
        </Pressable>
        {/* Resto de la fila: al tocarla se abre el editor. */}
        <Pressable onPress={onAbrir} accessibilityRole="button" accessibilityLabel={t('Cambiar tipo o categoría de {0}', fila.concepto)} style={estilos.cuerpo}>
          {/* Icono de la categoría. */}
          <GemaIcono icono={categoria.icono} color={categoria.color} tamano={32} tamanoIcono={16} />
          {/* Concepto y explicación. */}
          <View style={estilos.textos}>
            {/* Concepto legible. */}
            <Text style={[texto.normal, estilos.concepto]} numberOfLines={1}>
              {limpiarConcepto(fila.concepto)}
            </Text>
            {/* Fecha y explicación. */}
            <Text style={[estilos.explicacion, { color: explicacion.color }]} numberOfLines={1}>
              {fechaCorta(fila.fecha)} · {explicacion.texto}
            </Text>
          </View>
          {/* Importe con signo y color. */}
          <Text style={[estilos.importe, { color: esGasto ? colores.gasto : colores.ingreso }]} numberOfLines={1}>
            {esGasto ? '−' : '+'}
            {dinero(fila.importe)}
          </Text>
        </Pressable>
      </View>
      {/* Editor de tipo y categoría (solo si está abierto). */}
      {abierta ? (
        <View style={estilos.editor}>
          {/* Concepto completo tal como lo escribe el banco. */}
          <Text style={texto.secundario}>{fila.concepto}</Text>
          {/* Gasto o ingreso. */}
          <SelectorOpciones<TipoMovimiento>
            opciones={[
              { valor: 'gasto', etiqueta: t('Gasto'), icono: 'arrow-up', color: colores.gasto }, // Gasto.
              { valor: 'ingreso', etiqueta: t('Ingreso'), icono: 'arrow-down', color: colores.ingreso }, // Ingreso.
            ]}
            valor={fila.tipo}
            onCambiar={onTipo}
          />
          {/* Categorías en una fila que se desliza. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.categorias}>
            {categoriasDeTipo(fila.tipo).map((c) => {
              // ¿Es la elegida?
              const elegida = c.id === fila.categoriaId;
              // Píldora de la categoría.
              return (
                <Pressable
                  key={c.id} // Clave única.
                  onPress={() => onCategoria(c.id)} // Elegir esta categoría.
                  accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
                  aria-checked={elegida} // Si está elegida.
                  style={[estilos.pildora, elegida && { borderColor: c.color, backgroundColor: c.color + '1A', boxShadow: sombraTecla(colores, c.color) }]}
                >
                  {/* Icono de la categoría. */}
                  <Icono nombre={c.icono} tamano={14} color={c.color} />
                  {/* Nombre. */}
                  <Text style={[estilos.textoPildora, elegida && estilos.textoElegido]}>{c.nombre}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

// Estilos de la fila (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Contenedor de la fila y su editor.
  contenedor: { borderRadius: radio.m },
  // Con el editor abierto, fondo suave.
  contenedorAbierto: { ...hueco(c) },
  // Fila principal.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingVertical: espacio.xs, paddingHorizontal: espacio.xs },
  // Fila apagada (no se añadirá).
  apagada: { opacity: 0.45 },
  // Casilla cuadrada.
  casilla: {
    width: 22, // Ancho.
    height: 22, // Alto.
    ...hueco(c), // Hundida en el cristal (fondo y sombras).
    borderRadius: 6, // Esquinas algo redondeadas.
    borderWidth: 2, // Borde.
    alignItems: 'center', // Icono centrado.
    justifyContent: 'center', // Icono centrado.
  },
  // Cuerpo pulsable de la fila.
  cuerpo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Columna de textos.
  textos: { flex: 1, gap: 1 },
  // Concepto.
  concepto: { fontWeight: '600' },
  // Explicación bajo el concepto.
  explicacion: { fontSize: tipografia.pequeno },
  // Importe.
  importe: { fontSize: tipografia.normal, fontWeight: '700' },
  // Editor desplegado.
  editor: { gap: espacio.s, paddingHorizontal: espacio.s, paddingBottom: espacio.m, paddingTop: espacio.xs },
  // Fila de categorías.
  categorias: { gap: espacio.xs },
  // Píldora de categoría.
  pildora: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    gap: 4, // Separación.
    borderWidth: 1, // Borde.
    borderColor: c.cristalBorde, // Canto luminoso.
    borderRadius: radio.total, // Forma de píldora.
    paddingVertical: 6, // Relleno vertical.
    paddingHorizontal: espacio.s, // Relleno horizontal.
    backgroundColor: c.tarjeta, // Fondo.
    backgroundImage: BRILLO_TECLA, // Franja de luz arriba.
    boxShadow: sombraTecla(c, c.textoSecundario), // Tecla en relieve.
    marginBottom: 3, // Sitio para el canto.
  },
  // Texto de la píldora.
  textoPildora: { fontSize: tipografia.pequeno, color: c.texto },
  // Texto de la píldora elegida.
  textoElegido: { fontWeight: '700' },
}));

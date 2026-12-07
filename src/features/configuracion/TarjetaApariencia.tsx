// =============================================================================
// TARJETA "APARIENCIA" (MODO CLARO U OSCURO)
// -----------------------------------------------------------------------------
// Tres opciones para elegir cómo se ve la app:
//   - Claro:      fondos claros y texto oscuro.
//   - Oscuro:     fondos oscuros y texto claro (descansa la vista de noche).
//   - Automático: sigue el modo que tenga el móvil en cada momento.
// Cada opción lleva una pequeña muestra de cómo se ve. El cambio es inmediato.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, Text, View } from 'react-native';

// Componentes compartidos.
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual: paletas, medidas y tipos.
import { crearEstilos, espacio, paletaClara, paletaOscura, radio, relieveInterior, sombraTecla, useTema, type Apariencia, type Colores } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Las tres opciones con su texto, su icono y la paleta de la muestra.
const OPCIONES: { valor: Apariencia; etiqueta: string; icono: NombreIcono; muestra: Colores[] }[] = [
  { valor: 'claro', get etiqueta() { return t('Claro'); }, icono: 'sunny-outline', muestra: [paletaClara] }, // Claro.
  { valor: 'oscuro', get etiqueta() { return t('Oscuro'); }, icono: 'moon-outline', muestra: [paletaOscura] }, // Oscuro.
  { valor: 'sistema', get etiqueta() { return t('Automático'); }, icono: 'phone-portrait-outline', muestra: [paletaClara, paletaOscura] }, // Mitad y mitad.
];

// Componente TarjetaApariencia.
export function TarjetaApariencia() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Apariencia elegida.
  const apariencia = useAlmacen((estado) => estado.apariencia);
  // Acción para cambiarla.
  const cambiarApariencia = useAlmacen((estado) => estado.cambiarApariencia);

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Modo claro u oscuro')} icono="color-palette-outline">
      {/* Fila con las tres opciones. */}
      <View style={estilos.fila}>
        {OPCIONES.map((opcion) => {
          // ¿Es la opción elegida?
          const elegida = opcion.valor === apariencia;
          // Dibujamos la opción.
          return (
            <Pressable
              key={opcion.valor} // Clave única.
              onPress={() => cambiarApariencia(opcion.valor)} // Al tocar, se aplica.
              accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
              aria-checked={elegida} // ¿Está elegida?
              accessibilityLabel={t('Modo {0}', opcion.etiqueta.toLowerCase())} // Descripción.
              style={({ pressed }) => [estilos.opcion, elegida && estilos.elegida, pressed && estilos.pulsada]} // Estilo.
            >
              {/* Muestra en miniatura: una o dos mitades con el fondo y una "tarjeta". */}
              <View style={estilos.muestra}>
                {opcion.muestra.map((paleta, indice) => (
                  // Mitad (o entera) con el fondo de esa paleta.
                  <View key={indice} style={[estilos.mitad, { backgroundColor: paleta.fondo }]}>
                    {/* Mini tarjeta con una línea de "texto" y otra del color principal. */}
                    <View style={[estilos.miniTarjeta, { backgroundColor: paleta.tarjeta, borderColor: paleta.borde }]}>
                      <View style={[estilos.miniLinea, { backgroundColor: paleta.texto }]} />
                      <View style={[estilos.miniLinea, estilos.miniCorta, { backgroundColor: paleta.primario }]} />
                    </View>
                  </View>
                ))}
              </View>
              {/* Icono y, debajo, nombre de la opción. */}
              <View style={estilos.pie}>
                {/* Icono. */}
                <Icono nombre={opcion.icono} tamano={16} color={elegida ? colores.primario : colores.textoSecundario} />
                {/* Nombre. */}
                <Text style={[texto.secundario, elegida && estilos.textoElegido]} numberOfLines={1}>
                  {opcion.etiqueta}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {/* Explicación del modo automático. */}
      <Text style={texto.secundario}>{t('En automático, la app cambia sola cuando tu móvil pasa a modo oscuro.')}</Text>
    </Tarjeta>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila de opciones.
  fila: { flexDirection: 'row', gap: espacio.s },
  // Cada opción ocupa un tercio.
  opcion: {
    ...relieveInterior(c), // Lámina en relieve dentro de la tarjeta.
    flex: 1, // Mismo ancho para las tres.
    gap: espacio.s, // Separación interior.
    padding: espacio.s, // Relleno.
    borderRadius: radio.m + 2, // Esquinas.
    borderWidth: 1.5, // Borde.
  },
  // Opción elegida: borde y canto del color principal.
  elegida: { borderColor: c.primario, boxShadow: sombraTecla(c, c.primario) },
  // Al pulsar: se hunde un poco.
  pulsada: { opacity: 0.85, transform: [{ translateY: 2 }] },
  // Muestra en miniatura.
  muestra: { flexDirection: 'row', height: 54, borderRadius: radio.s, overflow: 'hidden', borderWidth: 1, borderColor: c.borde },
  // Cada mitad de la muestra.
  mitad: { flex: 1, padding: 6, justifyContent: 'center' },
  // Mini tarjeta dentro de la muestra.
  miniTarjeta: { borderRadius: 4, borderWidth: 1, padding: 5, gap: 4 },
  // Línea que imita un texto.
  miniLinea: { height: 4, borderRadius: 2, width: '80%' },
  // Línea más corta.
  miniCorta: { width: '45%' },
  // Icono encima del nombre (en fila no cabía «Automático» en negrita en un móvil de 390 px y se salía de la caja).
  pie: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  // Nombre de la opción elegida.
  textoElegido: { color: c.primario, fontWeight: '700' },
}));

// =============================================================================
// REJILLA DE PLANTILLAS (RÁPIDAS + PERSONALIZADA)
// -----------------------------------------------------------------------------
// Va dentro del bloque "Plantillas" de Ajustes. Muestra los repartos típicos
// que se aplican con un solo toque (por ejemplo, 70/20/10) y, al final, la
// plantilla "Personalizada": al tocarla se despliega debajo el editor para
// poner los porcentajes a mano.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { BarraSegmentada } from '@/compartido/componentes/Barras';
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, espacio, esPaletaOscura, radio, tinte, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Colores de cada grupo.
import { colorGrupo, colorSeccion } from './aspecto';
// Plantillas.
import { PLANTILLAS_REPARTO, type PlantillaReparto, type Reparto } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades de la tarjeta.
interface Props {
  reparto: Reparto; // Reparto guardado (para marcar la plantilla que coincide).
  personalizando: boolean; // ¿Está abierto el editor de la plantilla personalizada?
  onAplicar: (plantilla: PlantillaReparto) => void; // Se ejecuta al tocar una plantilla rápida.
  onPersonalizar: () => void; // Se ejecuta al tocar "Personalizada" (abre o cierra el editor).
}

// ¿El reparto coincide exactamente con la plantilla? (y no usa secciones propias).
export function coincide(reparto: Reparto, plantilla: PlantillaReparto): boolean {
  // Cada sección básica con el porcentaje de la plantilla y las propias a 0.
  return reparto.every((s) => (s.personalizada ? s.porcentaje === 0 : s.porcentaje === plantilla[s.grupo]));
}

// Componente RejillaPlantillas.
export function RejillaPlantillas({ reparto, personalizando, onAplicar, onPersonalizar }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿El reparto guardado es una de las plantillas rápidas?
  const esRapida = PLANTILLAS_REPARTO.some((p) => coincide(reparto, p));
  // "Personalizada" está marcada si se está editando o si el reparto no es ninguna plantilla rápida.
  const personalizadaElegida = personalizando || !esRapida;
  // Dibujamos la rejilla.
  return (
    <>
      {/* Cuadrícula de plantillas: dos por fila. */}
      <View style={estilos.rejilla}>
        {PLANTILLAS_REPARTO.map((plantilla) => {
          // ¿Es la que está aplicada ahora (y no se está personalizando)?
          const elegida = !personalizando && coincide(reparto, plantilla);
          // Dibujamos la plantilla.
          return (
            <Pulsable
              key={plantilla.nombre} // Clave única.
              onPress={() => onAplicar(plantilla)} // Aplicar.
              accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
              aria-checked={elegida} // ¿Está elegida?
              accessibilityLabel={`${plantilla.nombre}: ${plantilla.descripcion}`} // Descripción.
              style={[estilos.plantilla, elegida && estilos.elegida]} // Estilo con efecto de pulsar.
            >
              {/* Fila del icono y la marca de elegida. */}
              <View style={estilos.filaIcono}>
                {/* Icono de la plantilla. */}
                <Icono nombre={plantilla.icono} color={colores.primario} tamano={20} />
                {/* Marca si está elegida. */}
                {elegida ? <Icono nombre="checkmark-circle" color={colores.primario} tamano={18} /> : null}
              </View>
              {/* Nombre. */}
              <Text style={[texto.normal, estilos.nombre]}>{plantilla.nombre}</Text>
              {/* Barra con los tres porcentajes. */}
              <BarraSegmentada
                alto={6}
                segmentos={[
                  { valor: plantilla.gasto, color: colorGrupo('gasto', colores) }, // Gasto.
                  { valor: plantilla.ahorro, color: colorGrupo('ahorro', colores) }, // Ahorro.
                  { valor: plantilla.inversion, color: colorGrupo('inversion', colores) }, // Inversión.
                ]}
              />
              {/* Porcentajes en texto. */}
              <Text style={texto.secundario}>
                {plantilla.gasto} / {plantilla.ahorro} / {plantilla.inversion}
              </Text>
            </Pulsable>
          );
        })}
        {/* Plantilla "Personalizada": abre o cierra el editor de porcentajes. */}
        <Pulsable
          onPress={onPersonalizar} // Abre o cierra el editor.
          accessibilityRole="button" // Es un botón.
          aria-expanded={personalizando} // ¿Está abierto el editor? (un botón no puede decir «elegido» en la web: va en la etiqueta).
          accessibilityLabel={personalizadaElegida ? t('Personalizada (elegida): elige tú los porcentajes') : t('Personalizada: elige tú los porcentajes')} // Descripción y si está elegida.
          style={[estilos.plantilla, estilos.personalizada, personalizadaElegida && estilos.elegida]} // Estilo con efecto de pulsar.
        >
          {/* Fila del icono y la flecha de desplegar. */}
          <View style={estilos.filaIcono}>
            <Icono nombre="create-outline" color={colores.primario} tamano={20} />
            <Icono nombre={personalizando ? 'chevron-up' : 'chevron-down'} color={colores.primario} tamano={18} />
          </View>
          {/* Nombre. */}
          <Text style={[texto.normal, estilos.nombre]}>{t('Personalizada')}</Text>
          {/* Barra con las secciones del reparto guardado (si es personalizado). */}
          {!esRapida ? (
            <BarraSegmentada alto={6} segmentos={reparto.map((sec) => ({ valor: sec.porcentaje, color: colorSeccion(sec, colores) }))} />
          ) : null}
          {/* Explicación. */}
          <Text style={texto.secundario}>{personalizando ? t('Ajusta los porcentajes debajo') : t('Elige tú los porcentajes y añade secciones propias')}</Text>
        </Pulsable>
      </View>
      {/* Leyenda de los colores. */}
      <Text style={texto.secundario}>{t('Gasto / Ahorro / Inversión, en %.')}</Text>
    </>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Cuadrícula de dos columnas.
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Cada plantilla: casi media fila, un bloque teñido de la marca (sin bordes ni sombras).
  plantilla: {
    backgroundColor: c.relleno, // Relleno gris suave dentro de la tarjeta.
    flexBasis: '46%', // Algo menos de la mitad.
    flexGrow: 1, // Crece para rellenar la fila.
    gap: espacio.s, // Separación interior.
    padding: espacio.m, // Relleno.
    borderRadius: radio.m, // Esquinas concéntricas con la tarjeta.
    borderWidth: 2, // Hueco para el anillo (transparente si no está elegida).
    borderColor: 'transparent', // Sin anillo si no está elegida.
  },
  // La plantilla personalizada ocupa toda la fila.
  personalizada: { flexBasis: '100%' },
  // Plantilla elegida: teñida de la marca con un anillo de 2 px.
  elegida: { borderColor: c.primario, ...tinte(c.primario, esPaletaOscura(c)) },
  // Fila del icono.
  filaIcono: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  // Nombre en negrita.
  nombre: { fontWeight: '700' },
}));

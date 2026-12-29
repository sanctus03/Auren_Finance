// =============================================================================
// INICIO A TU GUSTO · LOS BLOQUES EN LA PÁGINA
// -----------------------------------------------------------------------------
// Dibuja en Inicio los bloques visibles, en su orden, y deja ordenarlos allí
// mismo arrastrando las tres rayas (≡) de la esquina de cada uno. Recibe el
// contenido ya creado: al cambiar el orden, React ve los mismos elementos y no
// vuelve a dibujar ninguna tarjeta, solo las mueve.
// =============================================================================

// Ganchos de React.
import { useEffect, useState, type ReactNode } from 'react';
// Componentes y tipos de React Native.
import { StyleSheet, View, type ViewStyle } from 'react-native';

// Sitio que dejan libre las tarjetas para las rayas.
import { HuecoEsquina } from '@/compartido/componentes/HuecoEsquina';
// Entrada en cascada.
import { Aparecer } from '@/compartido/efectos/Aparecer';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '@/compartido/efectos/efectos';
// Tema visual.
import { blancoTranslucido, crearEstilos, elevacion, espacio, radio, useTema } from '@/compartido/tema';
// Las tres rayas.
import { AsaMover } from './AsaMover';
// Diseño de Inicio.
import { bloquesVisibles, infoBloque, moverEntreVisibles, type IdBloqueInicio } from './diseno';
// ¿Está abierta la hoja «Personalizar Inicio»?
import { usePersonalizarInicio } from './personalizar';
// Gesto de arrastrar.
import { useArrastreFilas, VistaArrastre } from './useArrastreFilas';
// Diseño que se ve y su guardado un momento después.
import { useDisenoDiferido } from './useDisenoDiferido';

// Píxeles que dejan libres las cabeceras de las tarjetas.
const HUECO = 18;

// Dónde van las rayas en una tarjeta normal: a la altura de su cabecera.
const EN_TARJETA: ViewStyle = { top: 4, right: -2 };
// En los bloques sin tarjeta: en el margen de la página, con la zona más estrecha para no pisar nada.
const EN_MARGEN: ViewStyle = { top: 0, right: -16, width: 30 };
// Posición de las rayas en cada bloque.
const POSICION: Record<IdBloqueInicio, ViewStyle> = {
  total: { top: 12, right: 4 }, // Su cabecera es algo distinta.
  accesos: EN_MARGEN, // A la derecha del botón «Más».
  mes: EN_TARJETA, // Cabecera de tarjeta.
  cuentas: EN_TARJETA, // Cabecera de tarjeta.
  objetivos: EN_TARJETA, // Cabecera de tarjeta.
  baldosas: { top: 10, right: -2 }, // Junto a la flecha del asistente.
  nota: EN_MARGEN, // Junto al texto.
};

// Propiedades.
interface Props {
  contenidos: Record<IdBloqueInicio, ReactNode>; // Lo que se ve en cada bloque.
  totalAbierto: boolean; // ¿Está la evolución debajo del total? (entonces son dos tarjetas).
}

// Componente de la lista de bloques.
export function BloquesInicio({ contenidos, totalAbierto }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Diseño que se ve, cómo cambiarlo, aviso de arrastre y guardado inmediato.
  const { diseno, cambiar, arrastrar, guardarYa } = useDisenoDiferido();
  // Bloques visibles, en su orden.
  const visibles = bloquesVisibles(diseno);
  // Orden de la primera vez: marca el retraso de la cascada (y no cambia al reordenar).
  const [iniciales] = useState(visibles);
  // ¿Sin movimiento?
  const reducido = useMovimientoReducido();
  // Gesto de arrastrar.
  const motor = useArrastreFilas<IdBloqueInicio>({
    orden: visibles, // Solo lo que se ve.
    alOrdenar: (id, destino) => cambiar((actual) => moverEntreVisibles(actual, id, destino)), // Orden nuevo.
    alArrastrar: arrastrar, // Mientras se arrastra no se guarda.
    reducido, // Sin movimiento.
    separacion: espacio.l, // Hueco entre bloques.
    escala: 1.02, // Los bloques son grandes: crecen poco.
  });
  // Antes de abrirse la hoja se guarda lo pendiente, para que parta del orden que se ve.
  useEffect(() => usePersonalizarInicio.subscribe((estado) => { if (estado.abierta) guardarYa(); }), [guardarYa]);
  // Subir o bajar un puesto entre los visibles (lectores de pantalla).
  const moverUno = (id: IdBloqueInicio, direccion: -1 | 1) => cambiar((actual) => moverEntreVisibles(actual, id, bloquesVisibles(actual).indexOf(id) + direccion));
  // Con un solo bloque no hay nada que ordenar.
  const ordenable = visibles.length > 1;

  // Dibujamos la lista.
  return (
    <View style={estilos.lista}>
      {visibles.map((id, indice) => {
        // Lo que pone el arrastre en la fila y en la capa de debajo.
        const fila = motor.fila(id);
        const capa = motor.capa(id);
        // ¿No es una sola tarjeta? Entonces la capa levantada sobresale un poco.
        const holgado = id === 'accesos' || id === 'baldosas' || id === 'nota' || (id === 'total' && totalAbierto);
        // ¿Las rayas van sobre la tarjeta verde?
        const sobreVerde = id === 'total';
        // Fila del bloque.
        return (
          <VistaArrastre key={id} {...fila}>
            {/* Capa levantada, detrás: siempre dibujada, invisible hasta coger el bloque. */}
            <VistaArrastre {...capa} pointerEvents="none" style={[estilos.levantada, holgado && estilos.holgada, capa.style]} />
            {/* Entrada en cascada del contenido (35 ms entre bloques, hasta 6). */}
            <Aparecer retraso={Math.min(Math.max(0, iniciales.indexOf(id)), 6) * 35} estilo={estilos.contenido}>
              <HuecoEsquina.Provider value={ordenable ? HUECO : 0}>{contenidos[id]}</HuecoEsquina.Provider>
              {/* Las tres rayas, encima y fuera de la tarjeta: tocarlas no activa nada de debajo. */}
              {ordenable ? (
                <AsaMover
                  id={id} // Bloque.
                  nombre={infoBloque(id).nombre} // Para el lector de pantalla.
                  motor={motor} // Gesto de arrastrar.
                  primero={indice === 0} // Sin «Subir».
                  ultimo={indice === visibles.length - 1} // Sin «Bajar».
                  alMoverUno={moverUno} // Subir o bajar un puesto.
                  color={sobreVerde ? blancoTranslucido(0.7) : colores.textoSecundario} // Discretas.
                  colorLevantado={sobreVerde ? colores.blanco : colores.primario} // Al cogerlo.
                  tamano={id === 'accesos' || id === 'nota' ? 20 : 22} // Algo menores en el margen.
                  estilo={[estilos.asa, POSICION[id]]} // En su esquina.
                />
              ) : null}
            </Aparecer>
          </VistaArrastre>
        );
      })}
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Lista de bloques; «overflowAnchor» evita que Chrome mueva la página al reordenar.
  lista: { gap: espacio.l, overflowAnchor: 'none' } as ViewStyle,
  // Separación entre las tarjetas de un mismo bloque (total y evolución).
  contenido: { gap: espacio.l },
  // Capa del bloque levantado: fondo opaco y sombra alta.
  levantada: { ...StyleSheet.absoluteFill, borderRadius: radio.l, backgroundColor: c.elevada, boxShadow: elevacion(c, 2), opacity: 0 },
  // En los bloques que no son una sola tarjeta sobresale 8 px.
  holgada: { top: -8, right: -8, bottom: -8, left: -8 },
  // Las rayas, por encima del contenido.
  asa: { position: 'absolute', zIndex: 1 },
}));

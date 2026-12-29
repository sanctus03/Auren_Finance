// =============================================================================
// PANTALLA «CAMBIOS POR REVISAR»
// -----------------------------------------------------------------------------
// Cuando dos dispositivos cambian lo mismo, nada se pierde: aquí se ve cada
// caso en palabras normales (qué era y qué puso cada uno) y se elige con un
// botón.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// ¿Modo privado?
import { usePrivado } from '@/features/privacidad/privacidad';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Resolver un conflicto.
import { resolverConflicto } from './controlador';
// Conflictos en palabras.
import { describirConflicto, type LadoConflicto } from './textos';

// Un lado del conflicto: quién y qué puso.
function Lado({ lado }: { lado: LadoConflicto }) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  return (
    <View style={estilos.lado}>
      <Text style={texto.subtitulo}>{lado.encabezado}</Text>
      {lado.lineas.map((linea) => (
        <Text key={linea} style={texto.normal}>
          {linea}
        </Text>
      ))}
    </View>
  );
}

// Componente PantallaConflictos.
export default function PantallaConflictos() {
  // Textos del modo actual.
  const { texto } = useTema();
  // Datos necesarios.
  const conflictos = useAlmacen((s) => s.conflictos);
  const cuentas = useAlmacen((s) => s.cuentas);
  const movimientos = useAlmacen((s) => s.movimientos);
  const transferencias = useAlmacen((s) => s.transferencias);
  const moneda = useAlmacen((s) => s.moneda);
  // ¿Cifras ocultas? (el ojo de la cabecera).
  const privado = usePrivado();
  // Sin nada pendiente.
  if (conflictos.length === 0) {
    return (
      <Pantalla>
        <Text style={texto.normal}>{t('No hay nada por revisar.')}</Text>
      </Pantalla>
    );
  }
  // Una tarjeta por caso.
  return (
    <Pantalla>
      {conflictos.map((conflicto) => {
        // En palabras.
        const palabras = describirConflicto(conflicto, { cuentas, movimientos, transferencias, moneda, privado });
        return (
          <Tarjeta key={conflicto.id} titulo={palabras.titulo} icono="git-compare-outline">
            <Text style={texto.secundario}>{palabras.explicacion}</Text>
            <Lado lado={palabras.aplicada} />
            <Lado lado={palabras.descartada} />
            <Boton titulo={palabras.botonAplicada} variante="secundario" onPress={() => resolverConflicto(conflicto.id, 'aplicada')} />
            <Boton titulo={palabras.botonDescartada} onPress={() => resolverConflicto(conflicto.id, 'descartada')} />
          </Tarjeta>
        );
      })}
    </Pantalla>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos((c) => ({
  // Caja gris suave para cada versión.
  lado: { backgroundColor: c.relleno, borderRadius: radio.m, padding: espacio.m, gap: espacio.xs },
}));

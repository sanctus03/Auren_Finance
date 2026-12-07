// =============================================================================
// RUEDAS DE FECHA (ESTILO IPHONE)
// -----------------------------------------------------------------------------
// Las ruedas del iPhone para elegir una fecha, una junto a otra:
//   - Con día:  Día · Mes · Año
//   - Sin día:  Mes · Año   (para elegir un mes)
// Hay dos piezas:
//   - RuedasFecha: solo las ruedas, para meterlas dentro de otra ventana.
//   - HojaFecha:   una ventana que sube desde abajo con las ruedas, la fecha en
//                  palabras y los botones "Hoy" (y "Ayer"). Al pulsar "Hecho"
//                  devuelve la fecha.
// Las fechas son textos 'AAAA-MM-DD' (sin día, se usa el día 1).
// =============================================================================

// useState guarda la fecha que marcan las ruedas dentro de la ventana.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Funciones de fechas.
import { capitalizar, diasDelMes, fechaEnMes, fechaLegible, hoyTexto, nombresMes, sumarDias } from '../fechas';
// Tema visual.
import { crearEstilos, radio, useTema } from '../tema';
// Botón reutilizable.
import { Boton } from './Boton';
// Ventana que sube desde abajo.
import { HojaInferior } from './HojaInferior';
// Rueda de una columna y sus medidas.
import { ALTO_OPCION, HUECO_RUEDA, Rueda } from './Rueda';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Años hacia atrás y hacia delante que ofrece la rueda del año (desde el año actual).
const ANIOS_ATRAS = 10;
const ANIOS_DELANTE = 2;

// Nombres de los meses con mayúscula ("Enero"... "Diciembre"), en el idioma elegido.
export const mesesRueda = () => nombresMes().map(capitalizar);

// -----------------------------------------------------------------------------
// RuedasFecha: las ruedas juntas, con la franja del centro
// -----------------------------------------------------------------------------
// Propiedades de las ruedas.
interface PropsRuedas {
  fecha: string; // Fecha marcada ('AAAA-MM-DD').
  conDia: boolean; // ¿Se muestra la rueda del día?
  onCambiar: (fecha: string) => void; // Se ejecuta cuando alguna rueda se para en otra opción.
}

// Componente RuedasFecha.
export function RuedasFecha({ fecha, conDia, onCambiar }: PropsRuedas) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Año, mes (1 a 12) y día de la fecha marcada.
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  const dia = Number(fecha.slice(8, 10));
  // Año actual.
  const anioActual = Number(hoyTexto().slice(0, 4));
  // Primer y último año de la rueda (siempre incluye el de la fecha marcada).
  const primerAnio = Math.min(anioActual - ANIOS_ATRAS, anio);
  const ultimoAnio = Math.max(anioActual + ANIOS_DELANTE, anio);
  // Lista de años.
  const anios = Array.from({ length: ultimoAnio - primerAnio + 1 }, (_, i) => String(primerAnio + i));
  // Días que tiene el mes marcado (28 a 31).
  const totalDias = diasDelMes(fecha.slice(0, 7));

  // Construye la fecha con un año, mes y día (si el día no existe en ese mes, el último del mes).
  function componer(nuevoAnio: number, nuevoMes: number, nuevoDia: number): string {
    // Mes en formato 'AAAA-MM'.
    const mesTexto = `${nuevoAnio}-${String(nuevoMes).padStart(2, '0')}`;
    // Fecha dentro del mes (fechaEnMes ajusta el día si hace falta).
    return fechaEnMes(mesTexto, conDia ? nuevoDia : 1);
  }

  // Dibujamos las ruedas.
  return (
    <View style={estilos.ruedas}>
      {/* Franja del centro (marca la opción elegida en todas las ruedas). */}
      <View style={estilos.franja} pointerEvents="none" />
      {/* Rueda del día (solo si se elige el día). */}
      {conDia ? (
        <Rueda
          etiqueta={t('Día')} // Nombre para lectores de pantalla.
          opciones={Array.from({ length: totalDias }, (_, i) => String(i + 1))} // 1 a 28, 29, 30 o 31.
          indice={Math.min(dia, totalDias) - 1} // Día marcado.
          onCambiar={(i) => onCambiar(componer(anio, mes, i + 1))} // Nuevo día.
          flex={0.8} // Columna estrecha.
        />
      ) : null}
      {/* Rueda del mes. */}
      <Rueda
        etiqueta={t('Mes')} // Nombre para lectores de pantalla.
        opciones={mesesRueda()} // Enero a diciembre.
        indice={mes - 1} // Mes marcado.
        onCambiar={(i) => onCambiar(componer(anio, i + 1, dia))} // Nuevo mes.
        flex={1.7} // Columna ancha (nombres largos como "Septiembre").
      />
      {/* Rueda del año. */}
      <Rueda
        etiqueta={t('Año')} // Nombre para lectores de pantalla.
        opciones={anios} // Años disponibles.
        indice={anio - primerAnio} // Año marcado.
        onCambiar={(i) => onCambiar(componer(primerAnio + i, mes, dia))} // Nuevo año.
        flex={1.1} // Columna mediana.
      />
    </View>
  );
}

// -----------------------------------------------------------------------------
// HojaFecha: ventana con las ruedas para elegir una fecha o un mes
// -----------------------------------------------------------------------------
// Propiedades de la ventana.
interface PropsHoja {
  visible: boolean; // ¿Se ve la ventana?
  fecha: string; // Fecha con la que empiezan las ruedas ('AAAA-MM-DD').
  conDia: boolean; // ¿Se elige también el día?
  titulo?: string; // Título (por defecto "Elige el día" o "Elige el mes").
  onAceptar: (fecha: string) => void; // Se ejecuta al pulsar "Hecho".
  onCerrar: () => void; // Se ejecuta al cancelar o tocar fuera.
}

// Componente HojaFecha: solo existe mientras está abierta (así siempre empieza en la fecha recibida).
export function HojaFecha(props: PropsHoja) {
  // Cerrada: no se dibuja nada.
  if (!props.visible) return null;
  // Abierta: la ventana con las ruedas.
  return <HojaFechaAbierta {...props} />;
}

// Ventana abierta: ruedas, fecha en palabras y "Hoy".
function HojaFechaAbierta({ fecha, conDia, titulo, onAceptar, onCerrar }: PropsHoja) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Fecha que marcan las ruedas (empieza en la recibida).
  const [elegida, setElegida] = useState(fecha);
  // Año de la fecha marcada.
  const anio = elegida.slice(0, 4);
  // Dibujamos la ventana.
  return (
    <HojaInferior
      visible // Siempre visible mientras existe.
      titulo={titulo ?? (conDia ? t('Elige el día') : t('Elige el mes'))} // Título.
      onCerrar={onCerrar} // Cancelar.
      onAceptar={() => onAceptar(elegida)} // Hecho: devuelve la fecha marcada.
    >
      {/* Ruedas. */}
      <RuedasFecha fecha={elegida} conDia={conDia} onCambiar={setElegida} />
      {/* Fecha elegida, en palabras. */}
      <Text style={[texto.secundario, estilos.resumen]}>
        {conDia ? t('{0} de {1}', fechaLegible(elegida), anio) : t('{0} de {1}', mesesRueda()[Number(elegida.slice(5, 7)) - 1], anio)}
      </Text>
      {/* Accesos rápidos: hoy (y ayer si se elige el día). */}
      <View style={estilos.pie}>
        <Boton titulo={t('Hoy')} icono="today-outline" variante="secundario" compacto onPress={() => setElegida(hoyTexto())} />
        {conDia ? <Boton titulo={t('Ayer')} variante="secundario" compacto onPress={() => setElegida(sumarDias(hoyTexto(), -1))} /> : null}
      </View>
    </HojaInferior>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila de ruedas.
  ruedas: { flexDirection: 'row', position: 'relative' },
  // Franja gris del centro, detrás de las ruedas.
  franja: {
    position: 'absolute', // Detrás de las ruedas.
    left: 0, // De lado...
    right: 0, // ...a lado.
    top: HUECO_RUEDA, // A la altura de la opción del centro.
    height: ALTO_OPCION, // Alto de una opción.
    backgroundColor: c.relleno, // Franja gris (sin sombras hundidas).
    borderRadius: radio.s, // Esquinas redondeadas.
  },
  // Fecha elegida en palabras.
  resumen: { textAlign: 'center' },
  // Pie con los accesos rápidos, centrados.
  pie: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
}));

// =============================================================================
// PRIMEROS PASOS
// -----------------------------------------------------------------------------
// Guía que aparece en el Resumen mientras no hay ingresos configurados. Lista
// los pasos para empezar y marca los que ya están hechos.
// =============================================================================

// Navegación.
import { router, type Href } from 'expo-router';
// Componentes básicos de React Native.
import { Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Utilidades.
import { confirmar } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';

// Componente PrimerosPasos.
export function PrimerosPasos() {
  // Colores y textos del modo actual (claro u oscuro).
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Datos necesarios para saber qué pasos están hechos.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y fijos.
  const cargarDatosEjemplo = useAlmacen((estado) => estado.cargarDatosEjemplo); // Acción de ejemplo.

  // Lista de pasos: texto, si está hecho y a dónde lleva al tocarlo.
  const pasos: { texto: string; hecho: boolean; destino: Href }[] = [
    { texto: t('Añade tus cuentas bancarias y tu efectivo'), hecho: cuentas.length > 0, destino: '/' }, // Paso 1.
    { texto: t('Añade tu sueldo y otros ingresos mensuales'), hecho: recurrentes.some((r) => r.tipo === 'ingreso'), destino: '/plan' }, // Paso 2.
    { texto: t('Añade tus gastos fijos (alquiler, luz...)'), hecho: recurrentes.some((r) => r.tipo === 'gasto'), destino: '/plan' }, // Paso 3.
    { texto: t('Elige tus porcentajes de gasto, ahorro e inversión'), hecho: false, destino: '/configuracion' }, // Paso 4.
  ];

  // Carga los datos de ejemplo tras pedir confirmación si ya hay datos.
  async function probarConEjemplo() {
    // Si ya hay algo guardado, avisamos de que se sustituirá.
    const hayDatos = cuentas.length > 0 || recurrentes.length > 0;
    // Pedimos confirmación solo si hay datos.
    const aceptado = !hayDatos || (await confirmar(t('Cargar datos de ejemplo'), t('Se sustituirán tus datos actuales.'), t('Cargar')));
    // Si acepta, cargamos el ejemplo.
    if (aceptado) cargarDatosEjemplo();
  }

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('¡Bienvenido! Empieza en 4 pasos')}>
      {/* Explicación. */}
      <Text style={texto.secundario}>
        {t('Con tus ingresos, tus gastos fijos y tu reparto, la app calculará cuánto puedes gastar cada mes.')}</Text>
      {/* Lista de pasos. */}
      {pasos.map((paso, indice) => (
        // Cada paso es pulsable y lleva a su pantalla.
        <Pulsable
          variante="fila" // Resaltado de fila de lista.
          key={paso.texto} // Clave única.
          onPress={() => router.navigate(paso.destino)} // Navega al destino.
          accessibilityRole="button" // Es un botón.
          style={estilos.paso} // Estilo (el resaltado lo pone Pulsable).
        >
          {/* Icono: marca verde si está hecho; número si no. */}
          {paso.hecho ? (
            <Icono nombre="checkmark-circle" color={colores.ingreso} tamano={24} />
          ) : (
            <GemaIcono tamano={24}>
              <Text style={estilos.textoNumero}>{indice + 1}</Text>
            </GemaIcono>
          )}
          {/* Texto del paso (tachado si está hecho). */}
          <Text style={[texto.normal, estilos.flexible, paso.hecho && estilos.hecho]}>{paso.texto}</Text>
          {/* Flecha. */}
          <Icono nombre="chevron-forward" color={colores.textoSecundario} tamano={18} />
        </Pulsable>
      ))}
      {/* Botón para probar la app con datos de ejemplo. */}
      <Boton titulo={t('Probar con datos de ejemplo')} icono="flask-outline" variante="secundario" onPress={probarConEjemplo} />
    </Tarjeta>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila de cada paso.
  paso: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.xs, borderRadius: radio.s }, // Esquinas para el resaltado al pulsar.
  // Opacidad al pulsar.
  pulsado: { opacity: 0.6 },
  // Número en blanco y negrita.
  textoNumero: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 }, // Número en blanco sobre la burbuja de color.
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Texto tachado y gris para pasos hechos.
  hecho: { textDecorationLine: 'line-through', color: c.textoSecundario },
}));

// =============================================================================
// PANTALLA "CONFIGURACIÓN" (PESTAÑA AJUSTES)
// -----------------------------------------------------------------------------
// Reúne todo lo que se puede ajustar en la app (reorganizada en la 1.6.5):
//   0. Estado: logo, versión y cómo está protegida la app (cifrado, código).
//   1. Tu dinero: el reparto de ingresos (plantillas) y las cuentas con la
//      unidad monetaria.
//   2. Apariencia: modo claro u oscuro, efectos (animaciones y cristal) e idioma.
//   3. Seguridad y privacidad: código de bloqueo, Face ID y cifrado.
//   4. Datos: copia de seguridad cifrada, datos de ejemplo y borrar los datos.
// Las categorías propias se crean y editan en la pestaña Movimientos.
// =============================================================================

// Constants da acceso a la configuración de la app (por ejemplo, la versión).
import Constants from 'expo-constants';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Confirmaciones.
import { confirmar } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Tarjeta para guardar y recuperar copias de seguridad.
import { TarjetaCopiaSeguridad } from '@/features/copia-seguridad/TarjetaCopiaSeguridad';
// Desplegable de las cuentas y la moneda.
import { TarjetaConfigCuentas } from '@/features/cuentas/TarjetaConfigCuentas';
// Bloque del reparto de ingresos.
import { ConfiguracionReparto } from '@/features/reparto/ConfiguracionReparto';
// Tarjeta del bloqueo con código y el cifrado.
import { TarjetaSeguridad } from '@/features/seguridad/TarjetaSeguridad';
// Tarjeta del modo privado (cifras ocultas).
import { TarjetaPrivacidad } from '@/features/privacidad/TarjetaPrivacidad';
// Olvidar la contraseña recordada de la última copia (al borrar todos los datos).
import { olvidarContrasenaCopia } from '@/features/seguridad/boveda';
// Desconectar la copia automática en Dropbox (al borrar todos los datos).
import { desconectarDropbox } from '@/features/copia-nube/copiaAutomatica';
// Tarjeta del modo claro u oscuro.
import { TarjetaApariencia } from './TarjetaApariencia';
// Tarjeta de los efectos (animaciones y cristal).
import { TarjetaEfectos } from './TarjetaEfectos';
// Tarjeta de estado (logo, versión y protección) y la versión corta.
import { TarjetaEstado, versionCorta } from './TarjetaEstado';
// Tarjeta de la sincronización entre dispositivos.
import { TarjetaSincronizacion } from '@/features/sincronizacion/TarjetaSincronizacion';
// Invitaciones para crear cuentas (solo las ve quien puede invitar).
import { TarjetaInvitaciones } from '@/features/sincronizacion/TarjetaInvitaciones';
// Tarjeta del idioma.
import { TarjetaIdioma } from './TarjetaIdioma';
// Tarjeta de «Inicio a tu gusto».
import { TarjetaPersonalizarInicio } from '@/features/inicio/TarjetaPersonalizarInicio';
// Botón del ojo (modo privado).
import { BotonModoPrivado } from '@/features/privacidad/BotonModoPrivado';
// ¿Hay sincronización aquí?
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';
// Aviso de novedades.
import { useNovedades } from '@/features/novedades/estado';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Título de un apartado con su explicación opcional debajo.
function Apartado({ titulo, explicacion }: { titulo: string; explicacion?: string }) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Título y explicación.
  return (
    <View style={estilos.cabeceraSeccion}>
      {/* Título del apartado. */}
      <Text style={texto.seccion}>{titulo}</Text>
      {/* Explicación (si hay). */}
      {explicacion ? <Text style={texto.secundario}>{explicacion}</Text> : null}
    </View>
  );
}

// Componente de la pantalla.
export default function PantallaConfiguracion() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Acciones del almacén.
  const cargarDatosEjemplo = useAlmacen((estado) => estado.cargarDatosEjemplo); // Datos de ejemplo.
  const borrarTodo = useAlmacen((estado) => estado.borrarTodo); // Borrar todo.

  // Carga los datos de ejemplo tras confirmar.
  async function ejemplo() {
    // Pedimos confirmación porque se sustituyen los datos actuales.
    const aceptado = await confirmar(
      t('Cargar datos de ejemplo'), // Título.
      t('Se sustituirán tus datos por un ejemplo, también en tus otros dispositivos.'), // Mensaje.
      t('Cargar'), // Texto del botón.
    );
    // Si acepta, cargamos.
    if (aceptado) cargarDatosEjemplo();
  }

  // Borra todos los datos tras confirmar.
  async function borrar() {
    // Pedimos confirmación porque no se puede deshacer.
    const aceptado = await confirmar(
      t('Borrar todos los datos'), // Título.
      t('Se eliminarán tus cuentas, movimientos, ingresos, gastos fijos y ajustes, también en tus otros dispositivos. No se puede deshacer.'), // Mensaje.
      t('Borrar todo'), // Texto del botón.
    );
    // Si acepta, borramos.
    if (aceptado) {
      // Primero desconectamos Dropbox: así la app vacía nunca sustituye tus copias de la nube.
      await desconectarDropbox().catch(() => undefined);
      // Los datos de la app.
      borrarTodo();
      // Y la contraseña recordada de la última copia de seguridad.
      olvidarContrasenaCopia().catch(() => undefined);
    }
  }

  // Dibujamos la pantalla.
  return (
    <Pantalla titulo={t('Ajustes')} accion={<BotonModoPrivado />}>
      {/* ---------- 0. Estado de la app ---------- */}
      <TarjetaEstado />

      {/* ---------- Sincronización ---------- */}
      {SINCRONIZACION_DISPONIBLE ? (
        <>
          <Apartado titulo={t('Sincronización')} />
          <TarjetaSincronizacion />
          <TarjetaInvitaciones />
        </>
      ) : null}

      {/* ---------- 1. Tu dinero ---------- */}
      <Apartado
        titulo={t('Tu dinero')}
        explicacion={t('Cómo repartes tus ingresos entre gastar, ahorrar e invertir, y tus cuentas. La app usa el reparto para calcular cuánto puedes gastar.')}
      />
      <ConfiguracionReparto />
      <TarjetaConfigCuentas />

      {/* ---------- 2. Apariencia ---------- */}
      <Apartado titulo={t('Apariencia')} />
      <TarjetaApariencia />
      <TarjetaEfectos />
      <TarjetaIdioma />
      <TarjetaPersonalizarInicio />

      {/* ---------- 3. Seguridad y privacidad ---------- */}
      <Apartado titulo={t('Seguridad y privacidad')} explicacion={t('Protege la app con un código. Tus datos se guardan cifrados.')} />
      <TarjetaSeguridad />
      <TarjetaPrivacidad />

      {/* ---------- 4. Datos ---------- */}
      <Apartado titulo={t('Datos')} />
      {/* Copia de seguridad: guardar y recuperar todos los datos. */}
      <TarjetaCopiaSeguridad />

      {/* Datos. */}
      <Tarjeta titulo={t('Tus datos')} icono="lock-closed-outline">
        {/* Bloque de privacidad. */}
        <View style={estilos.fila}>
          {/* Icono de escudo. */}
          <Icono nombre="shield-checkmark-outline" color={colores.primario} />
          {/* Texto. */}
          <Text style={[texto.normal, estilos.flexible]}>
            {SINCRONIZACION_DISPONIBLE
              ? t('Tus datos se guardan cifrados en este dispositivo y en tu cuenta: el servidor no puede leerlos. La app no se conecta a tu banco.')
              : t('Tus datos se guardan solo en este dispositivo. La app no se conecta a tu banco.')}
          </Text>
        </View>
        {/* Cargar ejemplo. */}
        <Boton titulo={t('Cargar datos de ejemplo')} icono="flask-outline" variante="secundario" onPress={ejemplo} />
        {/* Borrar todo. */}
        <Boton titulo={t('Borrar todos los datos')} icono="trash-outline" variante="peligro" onPress={borrar} />
      </Tarjeta>

      {/* Versión de la app. */}
      <Text style={[texto.secundario, estilos.centrado]}>{t('Auren Finance · versión')}{' '}{versionCorta(Constants.expoConfig?.version)}</Text>
      <Boton titulo={t('Ver novedades')} icono="sparkles-outline" variante="texto" compacto onPress={useNovedades.getState().repasar} />
    </Pantalla>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos(() => ({
  // Título del apartado con su explicación.
  cabeceraSeccion: { gap: espacio.xs, marginTop: espacio.s },
  // Fila con icono y texto.
  fila: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start' },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Texto centrado.
  centrado: { textAlign: 'center' },
}));

// =============================================================================
// PANTALLA "INICIO" (PÁGINA PRINCIPAL)
// -----------------------------------------------------------------------------
// Es lo primero que se ve al abrir la app (con el logo centrado en la cabecera
// de cristal). Desde la 1.6.5 está ordenada de lo más útil a lo menos:
//   1. El dinero total entre todas las cuentas (bloque de cristal de color que
//      se inclina en 3D al tocarlo). Al tocarlo se abre debajo su evolución
//      prevista con la previsión de las cuentas remuneradas y de inversión.
//   2. Accesos rápidos: Gasto, Ingreso, Extracto y Más (el menú completo de
//      "¿Qué quieres apuntar?").
//   3. Tu mes: cuánto puedes gastar (con una barra que cambia de color al
//      acercarte al límite), ahorrar e invertir. Va antes que las cuentas
//      porque es la pregunta del día a día: "¿cuánto me queda?".
//   4. "Tus cuentas", en un solo bloque: el gráfico de anillo con cómo se
//      reparte el dinero y la fila deslizable con una ficha por cuenta,
//      ordenadas solas de más a menos dinero. Tocar una abre la pantalla de la
//      cuenta; la ficha "Añadir cuenta" del final crea una nueva.
//   5. Dos baldosas: "Inversión y mercados" y el "Asistente" (el chat de
//      dudas, que solo se abre desde aquí).
//   6. (1.7) Tus objetivos de ahorro más cercanos.
// Si todavía no hay cuentas, invita a crear la primera o a probar la app con
// datos de ejemplo.
//
// Inicio a tu gusto (1.7): el orden y los bloques que se ven los eliges tú
// en la hoja «Personalizar Inicio» (pulsación larga en la pestaña Inicio, el
// enlace del final o Ajustes → Apariencia). Se guarda en el dispositivo.
// En la cabecera, el ojo del modo privado oculta todas las cifras.
// =============================================================================

// router permite navegar entre pantallas.
import { router } from 'expo-router';
// Fragment agrupa sin caja; useMemo evita repetir cálculos si los datos no han cambiado; useState guarda si se ve la evolución.
import { Fragment, useMemo, useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { EstadoVacio } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Pedir confirmación antes de sustituir datos.
import { confirmar } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Fechas: mes actual y día de hoy.
import { hoyTexto, mesActual } from '@/compartido/fechas';
// Intereses cobrados en un mes.
import { interesesDelMes } from '@/features/cuentas/intereses';
// Cálculo de la capacidad del mes.
import { calcularResumenMes } from '@/features/resumen/capacidad';
// Cálculos de esta página.
import { dineroPositivo, repartoPorCuenta } from './calculos';
// Tarjeta con la capacidad de gasto, ahorro e inversión del mes.
import { TarjetaCapacidades } from './TarjetaCapacidades';
// Bloque "Tus cuentas" (anillo + fichas).
import { TarjetaCuentas } from './TarjetaCuentas';
// Evolución prevista del dinero total.
import { TarjetaEvolucion } from './TarjetaEvolucion';
// Bloque con el total.
import { TarjetaTotal } from './TarjetaTotal';
// Logo de la cabecera.
import { LogoCabecera } from './LogoCabecera';
// Botón del ojo (modo privado).
import { BotonModoPrivado } from '@/features/privacidad/BotonModoPrivado';
// Accesos rápidos (Gasto, Ingreso, Extracto y Más).
import { AccionesRapidas } from './AccionesRapidas';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Acceso a la pantalla de inversión y mercados.
import { TarjetaAccesoInversion } from '@/features/inversion/TarjetaAccesoInversion';
// Acceso al chat del asistente (solo está aquí, en Inicio).
import { TarjetaAccesoAsistente } from '@/features/asistente/TarjetaAccesoAsistente';
// Bloque de objetivos de ahorro.
import { TarjetaObjetivosInicio } from '@/features/objetivos/TarjetaObjetivosInicio';
// Diseño de Inicio (orden y bloques ocultos).
import { bloquesVisibles, leerDiseno, type IdBloqueInicio } from './diseno';
// Hoja «Personalizar Inicio» y cómo abrirla.
import { HojaPersonalizarInicio } from './HojaPersonalizarInicio';
import { abrirPersonalizarInicio } from './personalizar';

// Abre la pantalla de una cuenta (saldo, previsión y movimientos).
function abrirCuenta(id: string) {
  // Navegamos a la ruta /cuenta/[id] pasando el id.
  router.push({ pathname: '/cuenta/[id]', params: { id } });
}

// Abre el formulario para crear una cuenta nueva.
function nuevaCuenta() {
  // Navegamos a la ruta /editar-cuenta/nueva.
  router.push({ pathname: '/editar-cuenta/[id]', params: { id: 'nueva' } });
}

// Componente de la pantalla.
export default function PantallaInicio() {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos de la pantalla.
  const estilos = useEstilos();
  // ¿Se ve la evolución del dinero total?
  const [verEvolucion, setVerEvolucion] = useState(false);
  // Datos del almacén.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  const movimientos = useAlmacen((estado) => estado.movimientos); // Gastos e ingresos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos mensuales y gastos fijos.
  const reparto = useAlmacen((estado) => estado.reparto); // Secciones del reparto.
  const baseReparto = useAlmacen((estado) => estado.baseReparto); // Base del reparto.
  const hayOtrosDatos = useAlmacen((estado) => estado.movimientos.length > 0 || estado.recurrentes.length > 0); // ¿Hay algo más guardado?
  const cargarDatosEjemplo = useAlmacen((estado) => estado.cargarDatosEjemplo); // Acción de datos de ejemplo.
  const inicio = useAlmacen((estado) => estado.inicio); // Diseño de Inicio guardado.
  // Bloques que se ven, en su orden.
  const bloques = useMemo(() => bloquesVisibles(leerDiseno(inicio)), [inicio]);

  // Cuentas ordenadas de más a menos dinero, con su parte del total (solo se recalcula si cambian).
  const porciones = useMemo(() => repartoPorCuenta(cuentas), [cuentas]);
  // Intereses de las cuentas remuneradas cobrados este mes.
  const interesesMes = useAlmacen((estado) => interesesDelMes(estado.movimientos, mesActual()));
  // ¿Hay algo de dinero en positivo? (si no, el gráfico no tiene nada que mostrar).
  const hayDinero = dineroPositivo(cuentas) > 0;
  // Capacidad del mes en curso (solo se recalcula si cambian los datos).
  const resumen = useMemo(
    () => calcularResumenMes({ movimientos, recurrentes, reparto, baseReparto }, mesActual(), hoyTexto()), // Cálculo.
    [movimientos, recurrentes, reparto, baseReparto], // Datos de los que depende.
  );

  // Carga los datos de ejemplo; si ya hay datos, pide confirmación antes.
  async function probarConEjemplo() {
    // Solo preguntamos si se va a sustituir algo.
    const aceptado = !hayOtrosDatos || (await confirmar(t('Cargar datos de ejemplo'), t('Se sustituirán tus datos actuales.'), t('Cargar')));
    // Si acepta, cargamos el ejemplo.
    if (aceptado) cargarDatosEjemplo();
  }

  // Dibuja un bloque de Inicio (null si no tiene nada que enseñar).
  function bloque(id: IdBloqueInicio) {
    // Según el bloque.
    switch (id) {
      // Dinero total y, si se ha abierto, su evolución.
      case 'total':
        return (
          <Fragment key={id}>
            <TarjetaTotal cuentas={cuentas} interesesMes={interesesMes} abierta={verEvolucion} onPress={() => setVerEvolucion((v) => !v)} />
            {verEvolucion ? <TarjetaEvolucion cuentas={cuentas} /> : null}
          </Fragment>
        );
      // Accesos rápidos: Gasto, Ingreso, Extracto y Más.
      case 'accesos':
        return <AccionesRapidas key={id} />;
      // Tu mes: capacidad de gasto, ahorro e inversión.
      case 'mes':
        return <TarjetaCapacidades key={id} resumen={resumen} reparto={reparto} />;
      // Tus cuentas: gráfico de anillo y fichas en un solo bloque.
      case 'cuentas':
        return <TarjetaCuentas key={id} porciones={porciones} hayDinero={hayDinero} onAbrir={abrirCuenta} onNueva={nuevaCuenta} />;
      // Objetivos de ahorro más cercanos.
      case 'objetivos':
        return <TarjetaObjetivosInicio key={id} />;
      // Baldosas: inversión y mercados, y el asistente.
      case 'baldosas':
        return (
          <View key={id} style={estilos.baldosas}>
            <TarjetaAccesoInversion />
            <TarjetaAccesoAsistente />
          </View>
        );
      // Recordatorio de cómo se actualizan los saldos.
      case 'nota':
        return (
          <Text key={id} style={[texto.secundario, estilos.nota]}>
            {t('Los saldos los pones tú: la app no se conecta a tu banco. Cada gasto o ingreso que apuntas actualiza su cuenta, y puedes corregir el saldo cuando quieras desde la cuenta.')}
          </Text>
        );
      // Cualquier otro (no debería pasar): nada.
      default:
        return null;
    }
  }

  // Dibujamos la pantalla.
  return (
    <Pantalla centro={<LogoCabecera />} accion={<BotonModoPrivado />}>
      {/* Sin cuentas: el total, el mensaje de bienvenida y el asistente. Con cuentas: los bloques elegidos, en su orden. */}
      {cuentas.length === 0 ? (
        <>
          {/* Bloque con el dinero total (a cero). */}
          <TarjetaTotal cuentas={cuentas} interesesMes={interesesMes} abierta={false} onPress={() => undefined} />
          {/* Tarjeta con el mensaje de "aún no hay cuentas". */}
          <Tarjeta>
            {/* Mensaje vacío con botones. */}
            <EstadoVacio
              icono="card-outline"
              titulo={t('Empieza por tus cuentas')}
              mensaje={t('Añade tu cuenta del banco, tus ahorros, tus inversiones o tu efectivo y aquí verás todo tu dinero de un vistazo.')}
            >
              {/* Botón para crear la primera cuenta. */}
              <Boton titulo={t('Añadir mi primera cuenta')} icono="add" onPress={nuevaCuenta} />
              {/* Botón para ver la app con datos de ejemplo. */}
              <Boton titulo={t('Usar datos de ejemplo')} icono="flask-outline" variante="secundario" onPress={probarConEjemplo} />
            </EstadoVacio>
          </Tarjeta>

          {/* Acceso al asistente: también sin cuentas, para ayudar a empezar. */}
          <View style={estilos.baldosas}>
            <TarjetaAccesoAsistente />
          </View>
        </>
      ) : (
        <>
          {/* Bloques elegidos, en su orden. */}
          {bloques.map(bloque)}
          {/* Enlace para personalizar Inicio. */}
          <Boton titulo={t('Personalizar Inicio')} icono="options-outline" variante="texto" compacto onPress={abrirPersonalizarInicio} />
        </>
      )}
      {/* Hoja «Personalizar Inicio». */}
      <HojaPersonalizarInicio />
    </Pantalla>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos(() => ({
  // Fila de las dos baldosas (cada una ocupa la mitad).
  baldosas: { flexDirection: 'row', gap: espacio.m },
  // Nota final, centrada.
  nota: { textAlign: 'center', paddingHorizontal: espacio.s },
}));

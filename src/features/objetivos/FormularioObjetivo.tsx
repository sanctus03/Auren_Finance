// =============================================================================
// OBJETIVOS DE AHORRO · FORMULARIO (CREAR, EDITAR O BORRAR)
// -----------------------------------------------------------------------------
// Se abre como ventana desde la pantalla de objetivos o desde Inicio. Pide:
//   - El nombre («Viaje a Japón») y la cantidad que quieres reunir.
//   - Si tiene fecha límite (entonces la app calcula cuánto apartar al mes).
//   - Dónde está el dinero: en una cuenta (su saldo cuenta como ahorrado) o
//     apuntado a mano (con lo que ya tengas apartado).
//   - Un icono y un color.
// Arriba se ve cómo quedará. Dirección: /objetivo/nuevo o /objetivo/<id>.
// =============================================================================

// Navegación.
import { router, Stack, useLocalSearchParams } from 'expo-router';
// useState guarda lo que se va escribiendo.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorColor } from '@/compartido/componentes/SelectorColor';
import { SelectorFecha } from '@/compartido/componentes/SelectorFecha';
import { SelectorIcono } from '@/compartido/componentes/SelectorIcono';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { fechaEnMes, hoyTexto, mesActual, sumarMeses } from '@/compartido/fechas';
// Importes.
import { importeATexto } from '@/compartido/formato';
// Campo para importes (se tapa en modo privado mientras no se escribe en él).
import { CampoImporte } from '@/features/privacidad/CampoImporte';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Confirmación y nuevos ids.
import { confirmar, crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Reglas del formulario: errores y objetivo listo para guardar.
import { prepararObjetivo } from './formulario';
// Iconos, colores y largo máximo del nombre de los objetivos.
import { COLORES_OBJETIVO, ICONOS_OBJETIVO, LARGO_NOMBRE_OBJETIVO } from './tipos';

// Iconos de la galería (solo los nombres de icono).
const ICONOS = ICONOS_OBJETIVO.map((opcion) => opcion.icono);

// Componente del formulario.
export default function FormularioObjetivo() {
  // Id del objetivo ('nuevo' para crear).
  const { id } = useLocalSearchParams<{ id: string }>();
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Datos del almacén.
  const objetivos = useAlmacen((estado) => estado.objetivos); // Objetivos.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
  const guardarObjetivo = useAlmacen((estado) => estado.guardarObjetivo); // Guardar.
  const eliminarObjetivo = useAlmacen((estado) => estado.eliminarObjetivo); // Borrar.
  // Objetivo que se edita (si existe).
  const existente = objetivos.find((o) => o.id === id) ?? null;
  // Cuenta propuesta para uno nuevo: la primera de ahorro, si hay (si no, a mano).
  const cuentaAhorro = cuentas.find((c) => c.tipo === 'ahorro')?.id ?? null;

  // Datos del formulario (los del objetivo o valores por defecto).
  const [nombre, setNombre] = useState(existente?.nombre ?? ''); // Nombre.
  const [meta, setMeta] = useState(existente ? importeATexto(existente.meta) : ''); // Cantidad (texto).
  const [conFecha, setConFecha] = useState(existente ? existente.fecha !== null : true); // ¿Tiene fecha límite?
  // Fecha límite (por defecto, dentro de un año).
  const [fecha, setFecha] = useState(existente?.fecha ?? fechaEnMes(sumarMeses(mesActual(), 12), 1));
  // Cuenta donde vive el dinero (comprobamos que siga existiendo).
  const [cuentaId, setCuentaId] = useState<string | null>(
    existente ? (cuentas.some((c) => c.id === existente.cuentaId) ? existente.cuentaId : null) : cuentaAhorro,
  );
  const [ahorrado, setAhorrado] = useState(existente && existente.ahorrado > 0 ? importeATexto(existente.ahorrado) : ''); // Apartado a mano (texto).
  const [icono, setIcono] = useState(existente?.icono ?? ICONOS[0]); // Icono.
  const [color, setColor] = useState(existente?.color ?? COLORES_OBJETIVO[0]); // Color.
  const [intentado, setIntentado] = useState(false); // ¿Se intentó guardar?

  // Objetivo preparado con lo escrito: nombre limpio, errores y objetivo listo para guardar (ver formulario.ts).
  const preparado = prepararObjetivo(
    { nombre, meta, conFecha, fecha, cuentaId, ahorrado, icono, color }, // Lo escrito.
    existente, // Objetivo que se edita (o null al crear).
    hoyTexto(), // Hoy.
    crearId, // Id para un objetivo nuevo.
  );
  // Errores de cada campo (se muestran solo tras intentar guardar).
  const errores = preparado.errores;

  // Guarda el objetivo y vuelve atrás.
  function guardar() {
    // Marcamos el intento para mostrar errores.
    setIntentado(true);
    // Sin datos válidos no se guarda.
    if (!preparado.objetivo) return;
    // Guardamos (nuevo o editado).
    guardarObjetivo(preparado.objetivo);
    // Volvemos.
    router.back();
  }

  // Borra el objetivo tras confirmar.
  async function borrar() {
    // Solo si existe.
    if (!existente) return;
    // Pedimos confirmación (el dinero no se toca).
    const aceptado = await confirmar(t('Borrar objetivo'), t('Se borra la meta, no tu dinero: sigue en su cuenta o donde lo tengas.'), t('Borrar'));
    // Si acepta, lo borramos y volvemos.
    if (aceptado) {
      // Borrado.
      eliminarObjetivo(existente.id);
      // Volvemos.
      router.back();
    }
  }

  // Dibujamos el formulario.
  return (
    <Pantalla>
      {/* Título de la ventana. */}
      <Stack.Screen options={{ title: existente ? t('Editar objetivo') : t('Nuevo objetivo') }} />

      {/* Vista previa: icono con su color y el nombre. */}
      <View style={estilos.vista}>
        <GemaIcono icono={icono} color={color} tamano={72} tamanoIcono={34} />
        <Text style={[texto.subtitulo, estilos.centrado]} numberOfLines={1}>
          {preparado.nombre || t('Tu objetivo')}
        </Text>
      </View>

      {/* Nombre y cantidad. */}
      <Tarjeta>
        {/* Nombre. */}
        <CampoTexto
          etiqueta={t('Nombre')}
          valor={nombre}
          onCambiar={(valor) => setNombre(valor.slice(0, LARGO_NOMBRE_OBJETIVO))}
          placeholder={t('Por ejemplo: Viaje a Japón')}
          error={intentado ? errores.nombre : null}
        />
        {/* Cantidad que se quiere reunir. */}
        <CampoImporte
          etiqueta={t('¿Cuánto quieres reunir?')}
          valor={meta}
          onCambiar={setMeta}
          placeholder="3000"
          error={intentado ? errores.meta : null}
        />
      </Tarjeta>

      {/* Fecha límite. */}
      <Tarjeta titulo={t('¿Para cuándo?')} icono="calendar-outline">
        <SelectorOpciones<boolean>
          opciones={[
            { valor: true, etiqueta: t('Con fecha'), icono: 'calendar' }, // Con fecha.
            { valor: false, etiqueta: t('Sin prisa'), icono: 'infinite' }, // Sin fecha.
          ]}
          valor={conFecha}
          onCambiar={setConFecha}
        />
        {/* Fecha (si la tiene). */}
        {conFecha ? <SelectorFecha etiqueta={t('Fecha límite')} fecha={fecha} onCambiar={setFecha} /> : null}
        {/* Error de la fecha. */}
        {conFecha && intentado && errores.fecha ? <Text style={estilos.error}>{errores.fecha}</Text> : null}
        {/* Explicación. */}
        <Text style={texto.secundario}>
          {conFecha ? t('Con fecha, la app te dice cuánto apartar cada mes para llegar.') : t('Sin fecha, solo verás cuánto llevas y cuánto te falta.')}
        </Text>
      </Tarjeta>

      {/* Dónde está el dinero. */}
      <Tarjeta titulo={t('¿Dónde está el dinero?')} icono="wallet-outline">
        <SelectorOpciones<string | null>
          opciones={[
            { valor: null, etiqueta: t('Lo apunto a mano'), icono: 'create-outline' }, // A mano.
            ...cuentas.map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: 'card' as const, color: c.color })), // Cuentas.
          ]}
          valor={cuentaId}
          onCambiar={setCuentaId}
        />
        {/* A mano: lo que ya tienes apartado. */}
        {cuentaId === null ? (
          <CampoImporte
            etiqueta={t('Ya tengo apartado (opcional)')}
            valor={ahorrado}
            onCambiar={setAhorrado}
            placeholder="0"
            error={intentado ? errores.ahorrado : null}
          />
        ) : null}
        {/* Explicación. */}
        <Text style={texto.secundario}>
          {cuentaId === null
            ? t('Luego podrás añadir o retirar dinero del objetivo cuando quieras.')
            : t('El saldo de la cuenta cuenta como ahorrado. Si varios objetivos comparten cuenta, se reparte empezando por el de fecha más cercana.')}
        </Text>
      </Tarjeta>

      {/* Icono. */}
      <Tarjeta titulo={t('Icono')} icono="apps-outline">
        <SelectorIcono iconos={ICONOS} valor={icono} color={color} onCambiar={setIcono} />
      </Tarjeta>

      {/* Color. */}
      <Tarjeta titulo={t('Color')} icono="color-palette-outline">
        <SelectorColor colores={COLORES_OBJETIVO} valor={color} onCambiar={setColor} />
      </Tarjeta>

      {/* Guardar y borrar. */}
      <Boton titulo={existente ? t('Guardar cambios') : t('Crear objetivo')} icono="checkmark" onPress={guardar} />
      {existente ? <Boton titulo={t('Borrar objetivo')} icono="trash-outline" variante="peligro" onPress={borrar} /> : null}
    </Pantalla>
  );
}

// Estilos del formulario (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Vista previa centrada.
  vista: { alignItems: 'center', gap: espacio.xs, paddingVertical: espacio.s },
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Texto de error.
  error: { color: c.gasto, fontSize: 13 },
}));

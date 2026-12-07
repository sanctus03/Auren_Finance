// =============================================================================
// FORMULARIO DE INGRESO MENSUAL O GASTO FIJO
// -----------------------------------------------------------------------------
//   - Ruta /recurrente/nuevo?tipo=ingreso → nuevo ingreso mensual (ej. sueldo).
//   - Ruta /recurrente/nuevo?tipo=gasto   → nuevo gasto fijo (ej. alquiler).
//   - Ruta /recurrente/<id>               → editar uno existente.
// =============================================================================

// Navegación.
import { router, Stack, useLocalSearchParams } from 'expo-router';
// Estado local del formulario.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { Icono } from '@/compartido/componentes/Icono';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Formato de importes.
import { importeATexto, parsearImporte, simboloMoneda } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Utilidades.
import { confirmar, crearId, limitar } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Botón "Nueva categoría" que deja elegida la categoría creada.
import { useNuevaCategoria } from '@/features/categorias/useNuevaCategoria';
// Categorías.
import { categoriaPorDefecto, categoriasDeTipo } from '@/features/movimientos/categorias';
// Tipos de movimiento.
import type { TipoMovimiento } from '@/features/movimientos/tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Componente del formulario.
export default function FormularioRecurrente() {
  // Colores y textos del modo actual (claro u oscuro).
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Parámetros de la ruta.
  const parametros = useLocalSearchParams<{ id: string; tipo?: string }>();
  // Datos del almacén.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Lista actual.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda.
  const guardarRecurrente = useAlmacen((estado) => estado.guardarRecurrente); // Acción guardar.
  const eliminarRecurrente = useAlmacen((estado) => estado.eliminarRecurrente); // Acción eliminar.

  // Elemento original si estamos editando.
  const existente = recurrentes.find((r) => r.id === parametros.id);
  // Tipo: el del elemento existente o el de la ruta ("ingreso" o "gasto").
  const tipo: TipoMovimiento = existente?.tipo ?? (parametros.tipo === 'gasto' ? 'gasto' : 'ingreso');
  // ¿Es un ingreso?
  const esIngreso = tipo === 'ingreso';

  // Estado de cada campo.
  // ¿Es el primer ingreso mensual? Entonces proponemos "Sueldo" como nombre.
  const esPrimerIngreso = esIngreso && !recurrentes.some((r) => r.tipo === 'ingreso');
  const [nombre, setNombre] = useState(existente?.nombre ?? (esPrimerIngreso ? t('Sueldo') : '')); // Nombre.
  const [importe, setImporte] = useState(existente ? importeATexto(existente.importe) : ''); // Importe (texto).
  const [categoriaId, setCategoriaId] = useState(existente?.categoriaId ?? (esIngreso ? categoriaPorDefecto('ingreso') : 'vivienda')); // Categoría.
  // Cuenta (si existe) o la primera cuenta del usuario.
  const [cuentaId, setCuentaId] = useState<string | null>(
    existente ? (cuentas.some((c) => c.id === existente.cuentaId) ? existente.cuentaId : null) : (cuentas[0]?.id ?? null),
  );
  const [dia, setDia] = useState(existente?.diaDelMes ?? 1); // Día del mes.
  const [intentado, setIntentado] = useState(false); // ¿Se intentó guardar?
  // Botón "Nueva categoría": al crearla, queda elegida.
  const nuevaCategoria = useNuevaCategoria(tipo, setCategoriaId);

  // Validaciones.
  const errorNombre = nombre.trim() === '' ? t('Escribe un nombre') : null; // El nombre es obligatorio.
  const importeNumero = parsearImporte(importe); // Importe como número.
  const errorImporte = importeNumero === null || importeNumero <= 0 ? t('Escribe un importe mayor que 0') : null; // Importe válido.

  // Se ejecuta al pulsar "Guardar".
  function guardar() {
    // Marcamos el intento para mostrar errores.
    setIntentado(true);
    // Si hay errores, no guardamos.
    if (errorNombre || errorImporte || importeNumero === null) return;
    // Guardamos el ingreso mensual o gasto fijo.
    guardarRecurrente({
      id: existente?.id ?? crearId(), // Id.
      tipo, // Ingreso o gasto.
      nombre: nombre.trim(), // Nombre.
      importe: importeNumero, // Importe previsto.
      categoriaId, // Categoría.
      cuentaId, // Cuenta.
      diaDelMes: dia, // Día del mes.
      // Mantiene el comercio si vino de una suscripción detectada (para reconocer sus cargos y avisar de subidas).
      ...(existente?.comercio ? { comercio: existente.comercio } : {}),
    });
    // Cerramos el formulario.
    router.back();
  }

  // Se ejecuta al pulsar "Eliminar".
  async function eliminar() {
    // Solo si existe.
    if (!existente) return;
    // Pedimos confirmación.
    const aceptado = await confirmar(
      esIngreso ? t('Eliminar ingreso mensual') : t('Eliminar gasto fijo'), // Título.
      t('¿Seguro que quieres eliminar «{0}»? Los cobros o pagos que ya marcaste se conservan como movimientos.', existente.nombre), // Mensaje.
    );
    // Si cancela, no hacemos nada.
    if (!aceptado) return;
    // Eliminamos.
    eliminarRecurrente(existente.id);
    // Cerramos.
    router.back();
  }

  // Título de la ventana.
  const titulo = existente
    ? esIngreso
      ? t('Editar ingreso mensual') // Editando un ingreso.
      : t('Editar gasto fijo') // Editando un gasto fijo.
    : esIngreso
      ? t('Nuevo ingreso mensual') // Creando un ingreso.
      : t('Nuevo gasto fijo'); // Creando un gasto fijo.

  // Dibujamos el formulario.
  return (
    <Pantalla>
      {/* Título de la ventana. */}
      <Stack.Screen options={{ title: titulo }} />
      {/* Tarjeta con los campos. */}
      <Tarjeta>
        {/* Nombre. */}
        <CampoTexto
          etiqueta={t('Nombre')}
          valor={nombre}
          onCambiar={setNombre}
          placeholder={esIngreso ? t('Ej.: Sueldo, Pensión, Alquiler cobrado') : t('Ej.: Alquiler, Luz, Gimnasio')}
          error={intentado ? errorNombre : null}
        />
        {/* Importe. */}
        <CampoTexto
          etiqueta={esIngreso ? t('Importe neto que recibes cada mes') : t('Importe que pagas cada mes')}
          valor={importe}
          onCambiar={setImporte}
          placeholder="0,00"
          teclado="decimal-pad"
          sufijo={simboloMoneda(moneda)}
          error={intentado ? errorImporte : null}
          ayuda={t('Si cambia cada mes, pon una estimación. Al marcarlo como cobrado o pagado podrás ajustar el importe real.')}
        />
        {/* Categoría. */}
        <SelectorOpciones
          etiqueta={t('Categoría')}
          opciones={categoriasDeTipo(tipo).map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: c.icono, color: c.color }))}
          valor={categoriaId}
          onCambiar={setCategoriaId}
        />
        {/* Crear una categoría propia (se elige sola al volver). */}
        <Boton titulo={t('Nueva categoría')} icono="add" variante="texto" compacto onPress={nuevaCategoria} />
        {/* Cuenta. */}
        <SelectorOpciones<string | null>
          etiqueta={esIngreso ? t('¿En qué cuenta lo cobras?') : t('¿Desde qué cuenta lo pagas?')}
          opciones={[
            { valor: null, etiqueta: t('Ninguna'), icono: 'remove-circle-outline' }, // Sin cuenta.
            ...cuentas.map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: 'card' as const, color: c.color })), // Cuentas.
          ]}
          valor={cuentaId}
          onCambiar={setCuentaId}
        />
        {/* Día del mes con botones − y +. */}
        <View style={estilos.dia}>
          {/* Etiqueta. */}
          <Text style={[texto.normal, estilos.flexible]}>{esIngreso ? t('Día de cobro') : t('Día de pago')}</Text>
          {/* Botón restar un día (mínimo 1). */}
          <Pulsable onPress={() => setDia(limitar(dia - 1, 1, 31))} style={estilos.boton} accessibilityLabel={t('Un día menos')}>
            <Icono nombre="remove" color={colores.primario} />
          </Pulsable>
          {/* Día actual. */}
          <Text style={estilos.valorDia}>{dia}</Text>
          {/* Botón sumar un día (máximo 31). */}
          <Pulsable onPress={() => setDia(limitar(dia + 1, 1, 31))} style={estilos.boton} accessibilityLabel={t('Un día más')}>
            <Icono nombre="add" color={colores.primario} />
          </Pulsable>
        </View>
        {/* Nota sobre meses cortos. */}
        <Text style={texto.secundario}>{t('Si el mes tiene menos días (por ejemplo, febrero), se usará el último día.')}</Text>
      </Tarjeta>
      {/* Guardar. */}
      <Boton titulo={t('Guardar')} icono="checkmark" onPress={guardar} />
      {/* Eliminar, si estamos editando. */}
      {existente ? (
        <Boton titulo={esIngreso ? t('Eliminar ingreso') : t('Eliminar gasto fijo')} icono="trash-outline" variante="peligro" onPress={eliminar} />
      ) : null}
    </Pantalla>
  );
}

// Estilos del formulario (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila del día del mes.
  dia: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Botones − y + redondos.
  boton: {
    width: 36, // Ancho.
    height: 36, // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: c.primarioSuave, // Verde claro liso.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
  },
  // Número del día.
  valorDia: { minWidth: 28, textAlign: 'center', fontSize: tipografia.subtitulo, fontWeight: '700', color: c.texto },
}));

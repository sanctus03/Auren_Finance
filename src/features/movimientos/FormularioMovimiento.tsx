// =============================================================================
// FORMULARIO DE MOVIMIENTO (GASTO O INGRESO)
// -----------------------------------------------------------------------------
// Sirve para apuntar un gasto o ingreso nuevo, o para editar uno existente.
//   - Ruta /movimiento/nuevo?tipo=gasto   → apuntar un gasto.
//   - Ruta /movimiento/nuevo?tipo=ingreso → apuntar un ingreso extra.
//   - Ruta /movimiento/<id>               → editar ese movimiento.
// Al guardar, si el movimiento tiene una cuenta, su saldo se actualiza solo.
// En la web app se pueden adjuntar hasta 3 fotos del ticket o la factura: se
// cifran y se guardan justo antes de guardar el movimiento.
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
import { SelectorFecha } from '@/compartido/componentes/SelectorFecha';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { fechaEnMes, hoyTexto, mesActual } from '@/compartido/fechas';
// Formato de importes.
import { importeATexto, parsearImporte, simboloMoneda } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, esPaletaOscura, espacio, radio, tinte, useTema } from '@/compartido/tema';
// Utilidades.
import { confirmar, crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Botón "Nueva categoría" que deja elegida la categoría creada.
import { useNuevaCategoria } from '@/features/categorias/useNuevaCategoria';
// Fotos de los tickets: guardarlas cifradas y su tarjeta.
import { guardarTickets } from '@/features/tickets/almacenTickets';
import { TarjetaTickets, type FotoFormulario } from '@/features/tickets/TarjetaTickets';
// Categorías.
import { categoriaPorDefecto, categoriasDeTipo } from './categorias';
// Tipos.
import type { TipoMovimiento } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Componente del formulario.
export default function FormularioMovimiento() {
  // Colores y textos del modo actual (claro u oscuro).
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Parámetros de la ruta: id ('nuevo' o el id) y tipo (solo al crear).
  const parametros = useLocalSearchParams<{ id: string; tipo?: string }>();
  // Todos los datos que necesitamos del almacén.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y gastos fijos.
  const mesSeleccionado = useAlmacen((estado) => estado.mesSeleccionado); // Mes que se está viendo.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda.
  const guardarMovimiento = useAlmacen((estado) => estado.guardarMovimiento); // Acción guardar.
  const eliminarMovimiento = useAlmacen((estado) => estado.eliminarMovimiento); // Acción eliminar.

  // Movimiento original si estamos editando.
  const existente = movimientos.find((m) => m.id === parametros.id);
  // Tipo inicial: el del movimiento, el de la ruta o "gasto".
  const tipoInicial: TipoMovimiento = existente?.tipo ?? (parametros.tipo === 'ingreso' ? 'ingreso' : 'gasto');
  // Cuenta propuesta para movimientos nuevos: la del último movimiento de ese tipo, o la primera cuenta.
  const cuentaPropuesta =
    [...movimientos].reverse().find((m) => m.tipo === tipoInicial && m.cuentaId)?.cuentaId ?? cuentas[0]?.id ?? null;
  // Fecha propuesta: hoy si estamos viendo el mes actual; si no, el día 1 del mes que se está viendo.
  const fechaPropuesta = mesSeleccionado === mesActual() ? hoyTexto() : fechaEnMes(mesSeleccionado, 1);

  // Estado de cada campo.
  const [tipo, setTipo] = useState<TipoMovimiento>(tipoInicial); // Gasto o ingreso.
  const [importe, setImporte] = useState(existente ? importeATexto(existente.importe) : ''); // Importe (texto).
  const [categoriaId, setCategoriaId] = useState(existente?.categoriaId ?? categoriaPorDefecto(tipoInicial)); // Categoría.
  // Cuenta (comprobamos que siga existiendo).
  const [cuentaId, setCuentaId] = useState<string | null>(
    existente ? (cuentas.some((c) => c.id === existente.cuentaId) ? existente.cuentaId : null) : cuentaPropuesta,
  );
  const [fecha, setFecha] = useState(existente?.fecha ?? fechaPropuesta); // Fecha.
  const [nota, setNota] = useState(existente?.nota ?? ''); // Nota.
  const [intentado, setIntentado] = useState(false); // ¿Se intentó guardar?
  // Fotos del ticket: las ya guardadas (solo id) y las nuevas (con sus bytes, aún sin guardar).
  const [fotos, setFotos] = useState<FotoFormulario[]>(() => (existente?.tickets ?? []).map((id) => ({ id })));
  const [guardando, setGuardando] = useState(false); // ¿Se están cifrando las fotos?
  const [errorFotos, setErrorFotos] = useState<string | null>(null); // Error al guardar las fotos (o null).
  // Botón "Nueva categoría": al crearla, queda elegida.
  const nuevaCategoria = useNuevaCategoria(tipo, setCategoriaId);

  // Si el movimiento viene de un ingreso mensual o gasto fijo, buscamos cuál.
  const recurrente = existente?.recurrenteId ? recurrentes.find((r) => r.id === existente.recurrenteId) : undefined;
  // Convertimos el importe escrito en número.
  const importeNumero = parsearImporte(importe);
  // Error del importe: tiene que ser un número mayor que 0.
  const errorImporte = importeNumero === null || importeNumero <= 0 ? t('Escribe un importe mayor que 0, por ejemplo 12,50') : null;

  // Cambia el tipo y, si la categoría actual no es de ese tipo, pone la de por defecto.
  function cambiarTipo(nuevoTipo: TipoMovimiento) {
    // Guardamos el nuevo tipo.
    setTipo(nuevoTipo);
    // Comprobamos si la categoría elegida pertenece al nuevo tipo.
    const valida = categoriasDeTipo(nuevoTipo).some((c) => c.id === categoriaId);
    // Si no pertenece, ponemos la categoría por defecto del nuevo tipo.
    if (!valida) setCategoriaId(categoriaPorDefecto(nuevoTipo));
  }

  // Se ejecuta al pulsar "Guardar".
  async function guardar() {
    // Marcamos el intento para mostrar errores.
    setIntentado(true);
    // Si hay error en el importe (o ya se está guardando), no guardamos.
    if (errorImporte || importeNumero === null || guardando) return;
    // Fotos nuevas (las que traen bytes): primero se cifran y se guardan.
    const nuevas = fotos.flatMap((f) => (f.bytes ? [{ id: f.id, bytes: f.bytes }] : []));
    // Si hay alguna, las guardamos.
    if (nuevas.length > 0) {
      // Avisamos de que se está guardando.
      setGuardando(true);
      // Sin errores anteriores.
      setErrorFotos(null);
      // Intentamos guardarlas.
      try {
        // Cifradas con la llave de datos.
        await guardarTickets(nuevas);
      } catch (e) {
        // No se han podido guardar: avisamos y no guardamos el movimiento.
        setErrorFotos(e instanceof Error ? e.message : t('No se han podido guardar las fotos.'));
        // Ya no se está guardando.
        setGuardando(false);
        // Terminamos.
        return;
      }
    }
    // Ids de las fotos del movimiento.
    const tickets = fotos.map((f) => f.id);
    // Guardamos el movimiento (el almacén actualiza el saldo de la cuenta).
    guardarMovimiento({
      id: existente?.id ?? crearId(), // Id existente o uno nuevo.
      tipo, // Gasto o ingreso.
      importe: importeNumero, // Importe.
      fecha, // Fecha.
      categoriaId, // Categoría.
      cuentaId, // Cuenta (o null).
      nota: nota.trim(), // Nota sin espacios sobrantes.
      recurrenteId: existente?.recurrenteId ?? null, // Mantiene el enlace con su fijo, si lo tenía.
      // Mantiene de dónde viene (importado de un extracto o creado por la app), si lo tenía.
      ...(existente?.origen ? { origen: existente.origen } : {}),
      ...(existente?.automatico ? { automatico: existente.automatico } : {}),
      // Fotos del ticket (solo si hay alguna).
      ...(tickets.length > 0 ? { tickets } : {}),
    });
    // Cerramos el formulario.
    router.back();
  }

  // Se ejecuta al pulsar "Eliminar".
  async function eliminar() {
    // Solo se puede eliminar algo que existe.
    if (!existente) return;
    // Pedimos confirmación.
    const aceptado = await confirmar(t('Eliminar movimiento'), t('¿Seguro que quieres eliminarlo? Si tenía cuenta, su saldo se corregirá.'));
    // Si cancela, no hacemos nada.
    if (!aceptado) return;
    // Eliminamos el movimiento.
    eliminarMovimiento(existente.id);
    // Cerramos el formulario.
    router.back();
  }

  // Título de la ventana según el caso.
  const titulo = existente ? t('Editar movimiento') : tipo === 'gasto' ? t('Nuevo gasto') : t('Nuevo ingreso');

  // Dibujamos el formulario.
  return (
    // Pantalla con scroll.
    <Pantalla>
      {/* Título de la ventana. */}
      <Stack.Screen options={{ title: titulo }} />
      {/* Aviso si el movimiento es el cobro/pago de un ingreso mensual o gasto fijo. */}
      {existente?.recurrenteId ? (
        // Caja informativa.
        <View style={estilos.aviso}>
          {/* Icono de información. */}
          <Icono nombre="repeat" color={colores.primario} />
          {/* Texto explicativo. */}
          <Text style={[texto.secundario, estilos.flexible]}>
            {existente.tipo === 'ingreso' ? t('Cobro') : t('Pago')}{' '}{t('de «')}{recurrente?.nombre ?? existente.nota}{t('» de este mes. Si el importe real fue distinto, corrígelo aquí. Si lo eliminas, volverá a contar como previsto.')}</Text>
        </View>
      ) : null}
      {/* Aviso si el movimiento viene del extracto del banco. */}
      {existente?.origen === 'extracto' ? (
        // Caja informativa.
        <View style={estilos.aviso}>
          {/* Icono de documento. */}
          <Icono nombre="document-text-outline" color={colores.primario} />
          {/* Texto explicativo. */}
          <Text style={[texto.secundario, estilos.flexible]}>
            {t('Importado del extracto del banco. Cambiarlo o eliminarlo no modifica el saldo de la cuenta (el banco ya lo incluye).')}</Text>
        </View>
      ) : null}
      {/* Tarjeta con los campos. */}
      <Tarjeta>
        {/* Selector de tipo (no se muestra si viene de un ingreso/gasto fijo). */}
        {!existente?.recurrenteId ? (
          <SelectorOpciones<TipoMovimiento>
            etiqueta={t('Tipo')}
            opciones={[
              { valor: 'gasto', etiqueta: t('Gasto'), icono: 'arrow-down-circle', color: colores.gasto }, // Gasto.
              { valor: 'ingreso', etiqueta: t('Ingreso'), icono: 'arrow-up-circle', color: colores.ingreso }, // Ingreso.
            ]}
            valor={tipo}
            onCambiar={cambiarTipo}
          />
        ) : null}
        {/* Campo del importe. */}
        <CampoTexto
          etiqueta={t('Importe')}
          valor={importe}
          onCambiar={setImporte}
          placeholder="0,00"
          teclado="decimal-pad"
          sufijo={simboloMoneda(moneda)}
          error={intentado ? errorImporte : null}
        />
        {/* Selector de categoría con las categorías del tipo elegido. */}
        <SelectorOpciones
          etiqueta={t('Categoría')}
          opciones={categoriasDeTipo(tipo).map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: c.icono, color: c.color }))}
          valor={categoriaId}
          onCambiar={setCategoriaId}
        />
        {/* Crear una categoría propia (se elige sola al volver). */}
        <Boton titulo={t('Nueva categoría')} icono="add" variante="texto" compacto onPress={nuevaCategoria} />
        {/* Selector de cuenta: "Ninguna" más una opción por cuenta. */}
        <SelectorOpciones<string | null>
          etiqueta={tipo === 'gasto' ? t('¿Con qué cuenta pagaste?') : t('¿En qué cuenta lo recibiste?')}
          opciones={[
            { valor: null, etiqueta: t('Ninguna'), icono: 'remove-circle-outline' }, // Sin cuenta.
            ...cuentas.map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: 'card' as const, color: c.color })), // Cuentas.
          ]}
          valor={cuentaId}
          onCambiar={setCuentaId}
        />
        {/* Selector de fecha. */}
        <SelectorFecha etiqueta={t('Fecha')} fecha={fecha} onCambiar={setFecha} />
        {/* Campo de nota. */}
        <CampoTexto etiqueta={t('Nota (opcional)')} valor={nota} onCambiar={setNota} placeholder={t('Ej.: Cena con amigos')} />
      </Tarjeta>
      {/* Fotos del ticket o la factura (solo en la web app con cifrado). */}
      <TarjetaTickets fotos={fotos} onCambiar={setFotos} />
      {/* Error al guardar las fotos. */}
      {errorFotos ? <Text style={[texto.secundario, { color: colores.gasto }]}>{errorFotos}</Text> : null}
      {/* Botón de guardar. */}
      <Boton titulo={guardando ? t('Guardando…') : t('Guardar')} icono="checkmark" deshabilitado={guardando} onPress={guardar} />
      {/* Botón de eliminar si estamos editando. */}
      {existente ? <Boton titulo={t('Eliminar movimiento')} icono="trash-outline" variante="peligro" onPress={eliminar} /> : null}
    </Pantalla>
  );
}

// Estilos del formulario (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Caja de aviso verde claro.
  aviso: {
    flexDirection: 'row', // Icono y texto en fila.
    gap: espacio.s, // Separación.
    padding: espacio.m, // Relleno.
    borderRadius: radio.m, // Esquinas redondeadas.
    ...tinte(c.primario, esPaletaOscura(c)), // Fondo teñido de la marca, sin sombras.
  },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));

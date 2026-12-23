// =============================================================================
// TARJETA «SINCRONIZACIÓN» (EN AJUSTES)
// -----------------------------------------------------------------------------
// El detalle: en qué estado está, cuándo fue la última vez, con qué cuenta,
// «Sincronizar ahora» o «Reintentar», los conflictos por revisar, el borrado
// masivo en espera, la copia previa y «Cerrar sesión» (que borra los datos de
// este dispositivo y nunca tira cambios sin subir sin avisar).
// =============================================================================

// Hooks de React.
import { useEffect, useState } from 'react';
// Navegación.
import { router } from 'expo-router';
// Componentes básicos de React Native.
import { ActivityIndicator, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
import { Icono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fecha corta.
import { fechaCorta, hoyTexto } from '@/compartido/fechas';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Confirmaciones.
import { confirmar } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Guardar la copia en un archivo.
import { BotonCopiaArchivo } from './BotonCopiaArchivo';
// Acciones del controlador.
import { confirmarBorrado, nombreDeEste, recuperarDeLaNube, sincronizarAhora } from './controlador';
// El correo sin la marca de la prueba.
import { correoVisible } from './correo';
// Copia previa.
import { fechaCopiaPrevia, restaurarCopiaPrevia } from './copiaPrevia';
// Estado de la sincronización.
import { useSync } from './estadoSync';
// Sesión.
import { useSesion } from './sesion';
// Textos.
import { describirEstado, textoPendientes, textoUltimaSync } from './textos';

// Componente TarjetaSincronizacion.
export function TarjetaSincronizacion() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Estado, cuenta y conflictos.
  const estado = useSync((s) => s.visible);
  const correo = useSesion((s) => s.correo);
  const conflictos = useAlmacen((s) => s.conflictos.length);
  // Fecha de la copia previa (null = no hay).
  const [copia, setCopia] = useState<string | null>(null);
  // Cambios sin subir al intentar salir (undefined = no se está preguntando).
  const [alSalir, setAlSalir] = useState<number | null | undefined>(undefined);
  // Trabajando (saliendo).
  const [ocupado, setOcupado] = useState(false);
  // Mensaje de la última acción.
  const [mensaje, setMensaje] = useState<string | null>(null);

  // Al abrir, miramos si hay copia previa.
  useEffect(() => {
    let vivo = true;
    fechaCopiaPrevia()
      .then((fecha) => vivo && setCopia(fecha))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  // El estado en palabras y su color.
  const palabras = describirEstado(estado, conflictos);
  const color = { bien: colores.ingreso, neutro: colores.textoSecundario, aviso: colores.aviso, mal: colores.gasto }[palabras.tono];

  // Cierra la sesión (con aviso previo).
  async function cerrarSesion() {
    const aceptado = await confirmar(
      t('Cerrar sesión'), // Título.
      t('Se borrarán los datos de este dispositivo. Lo que ya está subido seguirá en tu cuenta.'), // Mensaje.
      t('Cerrar sesión'), // Botón.
    );
    if (!aceptado) return;
    setOcupado(true);
    const resultado = await useSesion.getState().salir({ perderPendientes: false });
    setOcupado(false);
    // Quedan cambios sin subir: hay que elegir.
    if (!resultado.hecho) setAlSalir(resultado.pendientes);
  }

  // «Subir y salir».
  async function subirYSalir() {
    setOcupado(true);
    await sincronizarAhora();
    const resultado = await useSesion.getState().salir({ perderPendientes: false });
    setOcupado(false);
    // Si sigue quedando algo, se vuelve a enseñar.
    if (!resultado.hecho) setAlSalir(resultado.pendientes);
  }

  // Recupera la copia previa.
  async function recuperarCopia() {
    const aceptado = await confirmar(
      t('Recuperar la copia previa'),
      t('Los datos actuales se sustituirán por los de la copia, en todos tus dispositivos.'),
      t('Recuperar'),
    );
    if (!aceptado) return;
    const hecho = await restaurarCopiaPrevia().catch(() => false);
    setMensaje(hecho ? t('Copia previa recuperada.') : t('No se ha podido recuperar la copia.'));
  }

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Tu cuenta')} icono="person-circle-outline">
      {/* Estado. */}
      <View style={estilos.fila} accessibilityLiveRegion="polite">
        <Icono nombre={palabras.icono} color={color} />
        <Text style={[texto.normal, estilos.flexible, { color }]}>{palabras.largo}</Text>
      </View>
      {/* Detalles. */}
      <View style={estilos.detalles}>
        <Text style={texto.secundario}>{t('Última sincronización: {0}', textoUltimaSync(estado.ultimaSync))}</Text>
        <Text style={texto.secundario}>{t('Cuenta: {0}', correoVisible(correo ?? ''))}</Text>
        <Text style={texto.secundario}>{t('Este dispositivo: {0}', nombreDeEste())}</Text>
      </View>
      {/* Borrado masivo en espera. */}
      {estado.fase === 'confirmar-borrado' ? (
        <>
          <Boton titulo={t('Borrar en todos los dispositivos')} variante="peligro" onPress={confirmarBorrado} />
          <Boton titulo={t('Recuperar desde la nube')} onPress={() => void recuperarDeLaNube()} />
        </>
      ) : (
        <Boton titulo={estado.fase === 'error' ? t('Reintentar') : t('Sincronizar ahora')} icono="refresh-outline" variante="secundario" onPress={() => void sincronizarAhora()} />
      )}
      {/* Conflictos. */}
      {conflictos > 0 ? <Boton titulo={t('Revisar cambios ({0})', conflictos)} icono="git-compare-outline" onPress={() => router.push('/conflictos')} /> : null}
      {/* Copia previa. */}
      {copia ? (
        <View style={estilos.detalles}>
          <Text style={texto.secundario}>{t('Copia previa del {0}, hecha antes de sincronizar por primera vez.', fechaCorta(hoyTexto(new Date(copia))))}</Text>
          <Boton titulo={t('Recuperar la copia previa')} icono="arrow-undo-outline" variante="texto" compacto onPress={recuperarCopia} />
          <BotonCopiaArchivo />
        </View>
      ) : null}
      {mensaje ? <Text style={texto.secundario}>{mensaje}</Text> : null}
      {/* Cerrar sesión. */}
      {ocupado ? <ActivityIndicator color={colores.primario} /> : <Boton titulo={t('Cerrar sesión')} icono="log-out-outline" variante="peligro" onPress={cerrarSesion} />}
      {/* Aviso de cambios sin subir. */}
      <HojaInferior visible={alSalir !== undefined} titulo={t('Cambios sin subir')} onCerrar={() => setAlSalir(undefined)}>
        <Text style={texto.normal}>
          {alSalir === null || alSalir === undefined
            ? t('No se puede comprobar que todo esté subido. Si sales, podrías perder cambios.')
            : t('Tienes {0}. Si sales ahora sin subirlos, se perderán.', textoPendientes(alSalir))}
        </Text>
        <Boton
          titulo={t('Subir y salir')}
          icono="cloud-upload-outline"
          onPress={() => {
            setAlSalir(undefined);
            void subirYSalir();
          }}
        />
        <Boton
          titulo={t('Salir y perderlos')}
          variante="peligro"
          onPress={() => {
            setAlSalir(undefined);
            void useSesion.getState().salir({ perderPendientes: true });
          }}
        />
      </HojaInferior>
    </Tarjeta>
  );
}

// Estilos de la tarjeta.
const useEstilos = crearEstilos(() => ({
  // Icono y texto.
  fila: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start' },
  // Ocupa lo que sobra.
  flexible: { flex: 1 },
  // Líneas de detalle.
  detalles: { gap: espacio.xs },
}));

// =============================================================================
// DESPLEGABLE "CONFIGURACIÓN DE CUENTAS" (AJUSTES)
// -----------------------------------------------------------------------------
// Una sola tarjeta desplegable con todo lo de las cuentas:
//   1. Gestión de cuentas: la lista de cuentas con su tipo, banco, final del
//      IBAN y saldo. Al tocar una se abre su pantalla (desde ahí se edita o se
//      borra). El botón de abajo añade una cuenta nueva.
//   2. Unidad monetaria: la moneda con la que se muestran los importes.
// Cerrada, enseña cuántas cuentas hay y la moneda elegida.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { FilaLista, Separador } from '@/compartido/componentes/Listas';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { TarjetaDesplegable } from '@/compartido/componentes/TarjetaDesplegable';
// Monedas disponibles.
import { MONEDAS, type CodigoMoneda } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Final del IBAN.
import { finalIban } from './iban';
// Información de cada tipo de cuenta.
import { infoTipoCuenta, type Cuenta } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Subtítulo de una cuenta: "Ahorro · BBVA · ····1234".
function subtitulo(cuenta: Cuenta): string {
  // Partes que existan.
  const partes = [infoTipoCuenta(cuenta.tipo).etiqueta, cuenta.banco.trim(), cuenta.iban ? `····${finalIban(cuenta.iban)}` : ''];
  // Unidas con un punto.
  return partes.filter((p) => p !== '').join(' · ');
}

// Componente TarjetaConfigCuentas.
export function TarjetaConfigCuentas() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Cuentas del usuario.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  // Moneda actual.
  const moneda = useAlmacen((estado) => estado.moneda);
  // Acción para cambiar la moneda.
  const cambiarMoneda = useAlmacen((estado) => estado.cambiarMoneda);
  // Nombre de la moneda elegida.
  const nombreMoneda = MONEDAS.find((m) => m.codigo === moneda)?.nombre ?? moneda;
  // Dibujamos el desplegable.
  return (
    <TarjetaDesplegable
      titulo={t('Configuración de cuentas')}
      resumen={`${cuentas.length === 1 ? t('1 cuenta') : t('{0} cuentas', cuentas.length)} · ${nombreMoneda}`}
      icono="wallet-outline"
    >
      {/* ---------- 1. Gestión de cuentas ---------- */}
      <Text style={texto.seccion}>{t('Gestión de cuentas')}</Text>
      {/* Explicación o lista. */}
      {cuentas.length === 0 ? (
        <Text style={texto.secundario}>{t('Aún no tienes cuentas. Añade la primera para llevar el saldo de cada una.')}</Text>
      ) : (
        <>
          {/* Explicación. */}
          <Text style={texto.secundario}>{t('Toca una cuenta para ver sus datos, editarla o eliminarla.')}</Text>
          {/* Lista de cuentas. */}
          {cuentas.map((c) => (
            <FilaLista
              key={c.id} // Clave única.
              icono={infoTipoCuenta(c.tipo).icono} // Icono del tipo.
              colorIcono={c.color} // Color de la cuenta.
              titulo={c.nombre} // Nombre.
              subtitulo={subtitulo(c)} // Tipo, banco e IBAN.
              valor={dinero(c.saldo)} // Saldo.
              colorValor={c.saldo < 0 ? colores.gasto : undefined} // Rojo si está en negativo.
              onPress={() => router.push({ pathname: '/cuenta/[id]', params: { id: c.id } })} // Abrir la cuenta.
            />
          ))}
        </>
      )}
      {/* Añadir otra cuenta. */}
      <Boton
        titulo={t('Añadir cuenta')}
        icono="add"
        variante="secundario"
        onPress={() => router.push({ pathname: '/editar-cuenta/[id]', params: { id: 'nueva' } })}
      />

      {/* Separación entre los dos apartados. */}
      <Separador />

      {/* ---------- 2. Unidad monetaria ---------- */}
      <View style={estilos.apartado}>
        {/* Título del apartado. */}
        <Text style={texto.seccion}>{t('Unidad monetaria')}</Text>
        {/* Selector de moneda. */}
        <SelectorOpciones<CodigoMoneda>
          opciones={MONEDAS.map((m) => ({ valor: m.codigo, etiqueta: m.nombre }))}
          valor={moneda}
          onCambiar={cambiarMoneda}
        />
        {/* Aclaración. */}
        <Text style={texto.secundario}>{t('Cambiar la moneda solo cambia cómo se muestran los importes; no los convierte.')}</Text>
      </View>
    </TarjetaDesplegable>
  );
}

// Estilos del desplegable.
const useEstilos = crearEstilos(() => ({
  // Apartado con separación interior.
  apartado: { gap: espacio.s },
}));

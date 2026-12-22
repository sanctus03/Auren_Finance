// =============================================================================
// PRUEBAS AUTOMÁTICAS · MODO PRIVADO
// -----------------------------------------------------------------------------
// Comprueban que las cifras se ocultan con «•••• €», que «Ocultar las cifras
// al abrir la app» las oculta ya y al volver a la app, que al bloquearse la
// app (con código) vuelven a ocultarse si se eligió, que el ojo se recuerda
// (pero no va en la copia) y qué cifras tapa el asistente.
// =============================================================================

// El almacenamiento falso de las pruebas.
import AsyncStorage from '@react-native-async-storage/async-storage';

// Formato de importes.
import { formatearMoneda } from '@/compartido/formato';
// Almacén de datos.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Texto de la copia de seguridad.
import { crearTextoCopia } from '@/features/copia-seguridad/copia';
// Estado del bloqueo.
import { useSeguridad } from '@/features/seguridad/seguridad';
// Funciones a probar.
import { alCambiarEstadoApp, CIFRA_OCULTA, ocultarImporte, taparCifras } from './privacidad';

// Antes de cada prueba: datos vacíos y cifras a la vista.
beforeEach(() => {
  // Datos iniciales, sin modo privado.
  useAlmacen.setState({ ...DATOS_INICIALES, modoPrivado: false });
});

// Cifra oculta.
describe('ocultarImporte', () => {
  // Puntos y el símbolo de la moneda.
  test('devuelve puntos con el símbolo de la moneda', () => {
    // Euros.
    expect(ocultarImporte('EUR')).toBe(`${CIFRA_OCULTA} €`);
    // No contiene ninguna cifra.
    expect(ocultarImporte('USD')).not.toMatch(/\d/);
  });
});

// Interruptores.
describe('interruptores del modo privado', () => {
  // Encender "al abrir" también oculta ya.
  test('«al abrir» oculta las cifras en el momento', () => {
    // Lo encendemos.
    useAlmacen.getState().cambiarPrivadoAlAbrir(true);
    // Las cifras ya están ocultas.
    expect(useAlmacen.getState().modoPrivado).toBe(true);
    // Apagarlo no vuelve a mostrar las cifras (eso se hace con el ojo).
    useAlmacen.getState().cambiarPrivadoAlAbrir(false);
    // Siguen ocultas.
    expect(useAlmacen.getState().modoPrivado).toBe(true);
  });

  // Al irse a segundo plano.
  test('al salir de la app se ocultan si se eligió', () => {
    // Elegido "al abrir", pero las cifras se mostraron a mano.
    useAlmacen.setState({ privadoAlAbrir: true, modoPrivado: false });
    // La app sigue en primer plano: nada cambia.
    alCambiarEstadoApp('active');
    // Siguen a la vista.
    expect(useAlmacen.getState().modoPrivado).toBe(false);
    // La app se va a segundo plano.
    alCambiarEstadoApp('background');
    // Ya están ocultas.
    expect(useAlmacen.getState().modoPrivado).toBe(true);
  });

  // Sin elegirlo, salir no cambia nada.
  test('sin «al abrir», salir no oculta nada', () => {
    // La app se va a segundo plano.
    alCambiarEstadoApp('background');
    // Siguen a la vista.
    expect(useAlmacen.getState().modoPrivado).toBe(false);
  });

  // Al bloquearse con código.
  test('al bloquearse la app se ocultan si se eligió', () => {
    // Elegido "al abrir", cifras a la vista.
    useAlmacen.setState({ privadoAlAbrir: true, modoPrivado: false });
    // La app está abierta...
    useSeguridad.setState({ estado: 'abierta' });
    // ...y se bloquea.
    useSeguridad.setState({ estado: 'bloqueada' });
    // Las cifras se han ocultado.
    expect(useAlmacen.getState().modoPrivado).toBe(true);
  });
});

// El ojo se recuerda.
describe('el ojo se recuerda', () => {
  // Se guarda con los datos y sobrevive a volver a cargarlos.
  test.each([true, false])('se guarda y se recupera como %s', async (privado) => {
    // Lo dejamos así.
    useAlmacen.getState().cambiarModoPrivado(privado);
    // Está entre lo que se guarda.
    expect(useAlmacen.persist.getOptions().partialize?.(useAlmacen.getState())).toMatchObject({ modoPrivado: privado });
    // Lo que ha quedado escrito en el dispositivo.
    const guardado = (await AsyncStorage.getItem('cuentas-claras-datos')) as string;
    // En memoria ponemos lo contrario (como una app recién arrancada)...
    useAlmacen.setState({ modoPrivado: !privado });
    // ...dejamos el dispositivo como estaba...
    await AsyncStorage.setItem('cuentas-claras-datos', guardado);
    // ...y volvemos a cargar.
    await useAlmacen.persist.rehydrate();
    // Vuelve como se dejó.
    expect(useAlmacen.getState().modoPrivado).toBe(privado);
  });

  // Sin «al abrir», ni salir ni bloquearse cambian el ojo.
  test.each([true, false])('salir y bloquearse lo dejan en %s', (privado) => {
    // Lo dejamos así.
    useAlmacen.setState({ modoPrivado: privado });
    // La app se va a segundo plano...
    alCambiarEstadoApp('background');
    // ...y se bloquea.
    useSeguridad.setState({ estado: 'abierta' });
    useSeguridad.setState({ estado: 'bloqueada' });
    // Sigue igual.
    expect(useAlmacen.getState().modoPrivado).toBe(privado);
  });

  // Es un ajuste del dispositivo: no viaja en la copia.
  test('no va en la copia de seguridad', () => {
    // Con las cifras ocultas.
    useAlmacen.setState({ modoPrivado: true });
    // El texto de la copia no lo menciona.
    expect(crearTextoCopia(useAlmacen.getState(), new Date(2026, 0, 1))).not.toContain('modoPrivado');
  });
});

// Tapar las cifras de un texto ya escrito.
describe('taparCifras', () => {
  // Cantidades que se tapan y números que se dejan.
  test.each([
    ['Tienes **1.234,56 €**.', 'Tienes **•••• €**.'], // En negrita.
    ['Son 5\u00a0€ y 12 euros', 'Son ••••\u00a0€ y •••• euros'], // Espacio fijo y palabra.
    ['gano 30000 al año', 'gano •••• al año'], // Sin moneda, por las cifras.
    ['1,234.56 y -950', '•••• y -••••'], // Formato inglés y negativo.
    ['$50, US$ 20 y MXN 75', '$••••, US$ •••• y MXN ••••'], // Moneda delante.
    ['**45** € o 3 mil, 10k', '**••••** € o •••• mil, ••••k'], // Negrita suelta, miles.
    ['el 100 % y el 19% de 2,5 %', 'el 100 % y el 19% de 2,5 %'], // Porcentajes.
    ['3 cuentas, día 5, a 12 km', '3 cuentas, día 5, a 12 km'], // Números pequeños.
    ['1. Comida: 45 € (30 %)', '1. Comida: •••• € (30 %)'], // Lista numerada.
  ])('%s', (antes, despues) => {
    // Comprobamos el resultado.
    expect(taparCifras(antes)).toBe(despues);
  });

  // Lo que escribe la app con su formato queda sin cifras.
  test.each(['EUR', 'USD', 'GBP', 'MXN', 'COP', 'ARS', 'CLP', 'PEN'] as const)('tapa los importes en %s', (moneda) => {
    // Un importe pequeño (solo se reconoce por la moneda) y uno grande.
    expect(taparCifras(`${formatearMoneda(7, moneda)} y ${formatearMoneda(12345.6, moneda)}`)).not.toMatch(/\d/);
  });
});

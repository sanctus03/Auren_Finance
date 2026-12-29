// =============================================================================
// ASISTENTE · USO GENERAL DE LA APP
// -----------------------------------------------------------------------------
// Primeros pasos, pestañas, ajustes, instalación, idioma, apariencia y lo que la
// app hace (y no hace).
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas de uso general.
export const APP = conTema('app', [
  // Qué es la app.
  {
    id: 'que-es-app',
    preguntas: ['¿Qué es Auren Finance?', '¿Para qué sirve esta app?', '¿Qué hace la app?', '¿Cómo funciona la app?', '¿Cómo funciona esto?', 'Explícame la app', '¿De qué va esto?'],
    claves: ['auren', 'finance', 'app', 'funciona'],
    respuesta: 'Auren Finance te ayuda a **controlar tus gastos y saber cuánto puedes gastar cada mes**. Apuntas tus cuentas, tus ingresos y gastos fijos y lo que vas gastando, y la app te dice cuánto te queda, en qué se va tu dinero y cuánto deberías ahorrar e invertir según tu reparto. Todo va cifrado, se sincroniza entre tus dispositivos con tu cuenta y no se conecta a tu banco.',
    relacionadas: ['primeros-pasos', 'capacidad-explicacion', 'pestanas'],
  },
  // Primeros pasos.
  {
    id: 'primeros-pasos',
    preguntas: ['¿Por dónde empiezo?', 'Primeros pasos', 'No entiendo nada', 'Estoy perdido', 'No sé cómo se usa', '¿Cómo empiezo a usar la app?', 'Soy nuevo, ¿qué hago?', 'Guía de inicio', 'Tutorial', '¿Cómo configuro la app?'],
    claves: ['empezar', 'empiezo', 'tutorial', 'guia', 'nuevo', 'configurar'],
    respuesta: 'En 4 pasos:\n1. **Inicio → Añadir mi primera cuenta**: tu cuenta del banco con su saldo actual.\n2. **Plan → Añadir ingreso mensual**: tu sueldo y el día que lo cobras.\n3. **Plan → Añadir gasto fijo**: alquiler, luz, internet, gimnasio...\n4. **Ajustes → Tu dinero → Plantillas del reparto**: elige tu reparto (por ejemplo 70 % gasto, 20 % ahorro, 10 % inversión).\nDesde ahí, apunta cada gasto en **Movimientos** con el botón **+** y la app te dirá cuánto te queda. Si solo quieres curiosear, prueba con los **datos de ejemplo**.',
    ir: 'nuevaCuenta',
    relacionadas: ['datos-ejemplo', 'gasto-apuntar', 'reparto-que-es'],
  },
  // Pestañas de la app.
  {
    id: 'pestanas',
    preguntas: ['¿Qué hay en cada pestaña?', 'Inicio', '¿Para qué sirve cada pantalla?', 'Pestañas de la app', 'Menú de abajo', '¿Dónde está cada cosa?', 'Secciones de la app'],
    claves: ['pestana', 'pestanas', 'pantallas', 'secciones'],
    respuesta: 'La barra de abajo tiene 5 pestañas:\n• **Inicio**: tu dinero total, tus cuentas, lo que puedes gastar este mes, inversión y mercados y este asistente.\n• **Resumen**: balance del mes o de varios meses, capacidad de gasto, reparto y en qué se va tu dinero.\n• **Movimientos**: calendario, historial de gastos e ingresos, importar extractos y tus categorías.\n• **Plan**: ingresos mensuales y gastos fijos, con su casilla de cobrado o pagado.\n• **Ajustes**: idioma, apariencia, seguridad, reparto, cuentas, moneda y copias de seguridad.',
    relacionadas: ['primeros-pasos', 'ajustes-que-hay'],
  },
  // Qué hay en Ajustes.
  {
    id: 'ajustes-que-hay',
    preguntas: ['¿Qué hay en Ajustes?', '¿Dónde están los ajustes?', 'Configuración', 'Ajustes de la app', '¿Dónde se configura la app?'],
    claves: ['ajustes', 'configuracion', 'opciones'],
    respuesta: 'En la pestaña **Ajustes** (la última de abajo). Arriba ves la **versión** y cómo está protegida la app (datos cifrados, con o sin código). Después, por apartados:\n• **Tu dinero**: las plantillas del reparto (gasto, ahorro e inversión) y «Configuración de cuentas» con la moneda.\n• **Apariencia**: modo claro, oscuro o automático, **Efectos** (animaciones y cristal) e idioma.\n• **Seguridad y privacidad**: código, Face ID y bloqueo automático.\n• **Datos**: copia de seguridad, datos de ejemplo y borrar todo.',
    ir: 'ajustes',
    relacionadas: ['idioma', 'codigo-poner', 'copia-guardar'],
  },
  // Datos de ejemplo.
  {
    id: 'datos-ejemplo',
    preguntas: ['¿Cómo pruebo la app con datos de ejemplo?', 'Cargar datos de ejemplo', 'Datos de prueba', 'Quiero ver la app con ejemplos', 'Modo demo', '¿Qué son los datos de ejemplo?'],
    claves: ['ejemplo', 'prueba', 'demo'],
    respuesta: 'Ve a **Ajustes → Datos → Cargar datos de ejemplo** (o, si aún no tienes cuentas, al botón **Usar datos de ejemplo** de Inicio). Se cargan cuentas, un sueldo, gastos fijos y gastos del mes para que veas cómo funciona todo. **Ojo**: sustituyen tus datos actuales; si ya tienes datos, guarda antes una copia de seguridad.',
    ir: 'ajustes',
    relacionadas: ['borrar-todo', 'copia-guardar'],
  },
  // Borrar todos los datos.
  {
    id: 'borrar-todo',
    preguntas: ['¿Cómo borro todos mis datos?', 'Empezar de cero', 'Reiniciar la app', 'Borrar todo', 'Resetear la app', 'Quitar los datos de ejemplo', 'Eliminar todos los datos'],
    claves: ['reiniciar', 'resetear', 'reset', 'cero'],
    respuesta: 'En **Ajustes → Datos → Borrar todos los datos**. Se borran cuentas, movimientos, plan y reparto, también en tus otros dispositivos, y **no se puede deshacer**: guarda antes una copia de seguridad si quieres conservar algo. También sirve para quitar los datos de ejemplo. Si solo quieres sacar tus datos de este dispositivo, usa **Cerrar sesión**.',
    ir: 'ajustes',
    relacionadas: ['copia-guardar', 'datos-ejemplo'],
  },
  // Idioma.
  {
    id: 'idioma',
    preguntas: ['¿Cómo cambio el idioma?', 'Poner la app en inglés', 'Cambiar a español', 'Change language', 'La app está en inglés', 'Idioma de la app', 'Traducir la app'],
    claves: ['idioma', 'ingles', 'espanol'],
    respuesta: 'En **Ajustes → Apariencia → Idioma** eliges **Español** o **English**. El cambio es inmediato y se guarda. (Este asistente, por ahora, responde en español.)',
    ir: 'ajustes',
    relacionadas: ['modo-oscuro', 'asistente-idioma'],
  },
  // Modo oscuro.
  {
    id: 'modo-oscuro',
    preguntas: ['¿Cómo pongo el modo oscuro?', 'Modo noche', 'Cambiar a modo claro', 'Tema oscuro', 'Apariencia de la app', 'La pantalla es muy blanca', 'Dark mode', 'Modo automático'],
    claves: ['oscuro', 'claro', 'apariencia', 'tema', 'automatico'],
    respuesta: 'En **Ajustes → Apariencia** eliges **Claro**, **Oscuro** o **Automático** (sigue al modo de tu móvil y cambia solo al anochecer si lo tienes así configurado).',
    ir: 'ajustes',
    relacionadas: ['idioma'],
  },
  // Moneda.
  {
    id: 'moneda',
    preguntas: ['¿Cómo cambio la moneda?', 'Poner dólares', 'Cambiar de euros a otra moneda', 'Unidad monetaria', '¿Qué monedas hay?', 'Usar pesos mexicanos', 'Currency'],
    claves: ['moneda', 'dolar', 'peso', 'libra', 'divisa'],
    respuesta: 'En **Ajustes → Tu dinero → Configuración de cuentas → Unidad monetaria**. Hay euro, dólar estadounidense, libra esterlina y pesos mexicano, colombiano, argentino y chileno y sol peruano. Solo cambia cómo se muestran los importes: **no convierte** las cantidades al cambio del día.',
    ir: 'ajustes',
    relacionadas: ['varias-monedas'],
  },
  // Varias monedas a la vez.
  {
    id: 'varias-monedas',
    preguntas: ['¿Puedo tener cuentas en varias monedas?', 'Una cuenta en dólares y otra en euros', '¿Convierte la app las divisas?', 'Cambio de divisa automático'],
    claves: ['varias', 'convertir', 'conversion', 'cambio'],
    respuesta: 'De momento la app usa **una sola moneda para todo**. Si tienes una cuenta en otra divisa, apunta su saldo convertido a tu moneda principal y actualízalo de vez en cuando desde **Editar cuenta**. Puedes ver el cambio euro/dólar o euro/libra en **Inicio → Inversión y mercados**.',
    relacionadas: ['moneda', 'cuenta-editar-saldo'],
  },
  // Instalar en iPhone.
  {
    id: 'instalar-iphone',
    preguntas: ['¿Cómo instalo la app en el iPhone?', 'Añadir a pantalla de inicio', 'Descargar la app', '¿Está en la App Store?', 'Instalar en iOS', 'Poner el icono en el móvil', 'Instalar la app'],
    claves: ['instalar', 'iphone', 'app store', 'icono', 'safari'],
    respuesta: 'Es gratis y sin App Store:\n1. Abre **sanctus03.github.io/Auren_Finance** en **Safari**.\n2. Toca **Compartir** (el cuadrado con la flecha) → **Añadir a pantalla de inicio** → **Añadir**.\n3. Abre siempre la app desde el icono **Auren Finance**: se ve a pantalla completa, funciona sin conexión y tus datos se guardan cifrados en el iPhone y en tu cuenta.',
    relacionadas: ['instalar-android', 'actualizar-app', 'sin-internet'],
  },
  // Instalar en Android.
  {
    id: 'instalar-android',
    preguntas: ['¿Cómo instalo la app en Android?', 'Instalar en Samsung', '¿Está en Google Play?', 'Instalar con Chrome', 'Añadir a inicio en Android'],
    claves: ['android', 'chrome', 'google play', 'samsung'],
    respuesta: 'Abre **sanctus03.github.io/Auren_Finance** en **Chrome**, toca el menú **⋮** y elige **Instalar aplicación** (o **Añadir a pantalla de inicio**). Aparecerá el icono de Auren Finance como una app más. No está en Google Play: no hace falta.',
    relacionadas: ['instalar-iphone', 'actualizar-app'],
  },
  // Ordenador.
  {
    id: 'ordenador',
    preguntas: ['¿Puedo usar la app en el ordenador?', 'Usar en el PC', 'Abrir en el Mac', 'Versión de escritorio', '¿Funciona en el portátil?'],
    claves: ['ordenador', 'pc', 'mac', 'portatil', 'escritorio', 'windows'],
    respuesta: 'Sí: abre la misma dirección en el navegador del ordenador y **entra con tu cuenta**. Verás lo mismo que en el móvil, y los cambios de uno aparecen en el otro.',
    relacionadas: ['sincronizar', 'copia-guardar'],
  },
  // Sincronizar entre dispositivos.
  {
    id: 'sincronizar',
    preguntas: ['¿Se sincroniza entre dispositivos?', '¿Puedo usar la app en dos móviles?', 'Compartir la app con mi pareja', 'Usar la misma cuenta en el iPad', '¿Hay sincronización en la nube?', '¿Cómo sincronizo?', '¿Cómo sincronizo el móvil con el ordenador?', 'Varios usuarios'],
    claves: ['sincronizar', 'sincronizacion', 'nube', 'pareja', 'compartir', 'usuarios'],
    respuesta: 'Sí, desde la **2.0**. Entra con la **misma cuenta** (correo y contraseña) en el móvil y en el ordenador: lo que apuntas en uno aparece en el otro, con las fotos de los tickets. Sin internet puedes seguir apuntando y se sube al volver la conexión. Si cambias lo mismo en dos sitios a la vez, la app te deja elegir en **Cambios por revisar**. El detalle está en **Ajustes → Sincronización**.',
    ir: 'ajustes',
    relacionadas: ['invitar', 'cuenta-contrasena', 'datos-donde'],
  },
  // Invitar a otra persona.
  {
    id: 'invitar',
    preguntas: ['¿Cómo invito a alguien?', 'Invitar a un amigo', '¿Cómo creo una invitación?', 'No tengo código de invitación', '¿Cómo me registro?'],
    claves: ['invitar', 'invitacion', 'registrarse'],
    respuesta: 'Las cuentas solo se crean **con invitación**: cada una sirve una vez y caduca a los 7 días. Si tu cuenta puede invitar, verás **Ajustes → Sincronización → Invitar a alguien**: crea un enlace y mándaselo a la otra persona. Cada persona tiene su propia cuenta y **sus propios datos**, no ve los tuyos. Si no tienes invitación, pídesela a quien te habló de la app; mientras tanto puedes guardar una copia de tus datos desde la pantalla de entrada.',
    ir: 'ajustes',
    relacionadas: ['sincronizar', 'datos-donde'],
  },
  // Contraseña de la cuenta.
  {
    id: 'cuenta-contrasena',
    preguntas: ['¿Qué pasa si pierdo la contraseña?', 'He olvidado la contraseña de mi cuenta', 'Recuperar mi cuenta', '¿Qué es el código de recuperación?', 'No puedo entrar en mi cuenta'],
    claves: ['contrasena cuenta', 'codigo de recuperacion'],
    respuesta: 'En la pantalla de entrada toca **He olvidado la contraseña**: recibirás un correo con un enlace. Para poner una nueva necesitas además el **código de recuperación** que se enseñó al crear la cuenta. Como todo va cifrado, **sin la contraseña y sin ese código nadie puede recuperar lo que hay en la nube**, tampoco la app: guárdalos en tu gestor de contraseñas y haz de vez en cuando una copia de seguridad.',
    relacionadas: ['copia-guardar', 'sincronizar'],
  },
  // Conectar con el banco.
  {
    id: 'conectar-banco',
    preguntas: ['¿Se conecta con mi banco?', '¿Puedo vincular mi banco?', '¿Lee mis movimientos automáticamente?', 'Sincronizar con el banco', 'Conectar BBVA', 'Open banking', '¿Por qué no se actualiza solo el saldo?'],
    claves: ['vincular', 'conectar', 'automaticamente', 'open banking'],
    respuesta: '**No**, y es a propósito: así nadie más que tú tiene acceso a tus cuentas. El saldo lo indicas tú y se actualiza solo cada vez que apuntas un gasto o un ingreso en esa cuenta. Para no apuntar todo a mano, puedes **importar el extracto del banco en PDF** desde Movimientos.',
    ir: 'extracto',
    relacionadas: ['extracto-importar', 'cuenta-editar-saldo'],
  },
  // Gratis.
  {
    id: 'app-gratis',
    preguntas: ['¿La app es gratis?', '¿Cuánto cuesta?', '¿Hay que pagar?', '¿Tiene suscripción?', '¿Tiene anuncios?', '¿Es de pago?'],
    claves: ['gratis', 'precio', 'cuesta', 'anuncios', 'publicidad', 'pago'],
    respuesta: 'Es **gratis**, sin anuncios ni suscripciones, y no vende datos (además, van cifrados: nadie más puede leerlos).',
    relacionadas: ['datos-donde', 'quien-hizo'],
  },
  // Actualizar la app.
  {
    id: 'actualizar-app',
    preguntas: ['¿Cómo actualizo la app?', 'Hay una versión nueva', 'No me sale la actualización', '¿Cómo sé si tengo la última versión?', 'Actualizar Auren Finance', '¿Qué versión tengo?'],
    claves: ['actualizar', 'version', 'ultima'],
    respuesta: 'La app **se actualiza sola** al abrirla con conexión. Si no ves los cambios, ciérrala del todo (desliza hacia arriba en el selector de apps) y vuelve a abrirla un par de veces. La versión que tienes aparece al final de **Ajustes**.',
    ir: 'ajustes',
    relacionadas: ['no-actualiza'],
  },
  // Funciona sin internet.
  {
    id: 'sin-internet',
    preguntas: ['¿Funciona sin internet?', '¿Necesito conexión?', 'Usar la app sin datos móviles', 'Modo avión', '¿Funciona offline?'],
    claves: ['internet', 'offline', 'avion', 'conexion'],
    respuesta: 'Sí. Una vez instalada y con tu cuenta abierta, la app y este asistente funcionan **sin conexión**: lo que apuntes se sube al volver internet. Sí lo necesitan entrar en la cuenta, sincronizar, la copia en Dropbox, la pantalla de **mercados** y los precios de tu cartera (para traerlos) y las actualizaciones de la app.',
    relacionadas: ['mercados-no-cargan', 'actualizar-app'],
  },
  // Notificaciones y recordatorios.
  {
    id: 'notificaciones',
    preguntas: ['¿La app manda notificaciones?', 'Recordatorios de pagos', 'Avisarme cuando tenga que pagar', 'Alertas de gasto', '¿Me avisa si me paso?'],
    claves: ['notificaciones', 'recordatorio', 'alerta', 'avisos'],
    respuesta: 'Por ahora la app **no envía notificaciones**. Lo que sí hace es avisarte dentro de ella: en **Inicio** y **Resumen** la barra de tu capacidad de gasto cambia de color (bien, justo, te has pasado) y en **Plan** ves qué gastos fijos quedan por pagar este mes.',
    relacionadas: ['estado-mes', 'fijo-marcar'],
  },
  // Exportar a Excel.
  {
    id: 'exportar-excel',
    preguntas: ['¿Puedo exportar a Excel?', 'Descargar mis movimientos', 'Exportar a CSV', 'Sacar los datos de la app', 'Imprimir mis gastos'],
    claves: ['excel', 'csv', 'exportar', 'imprimir', 'hoja de calculo'],
    respuesta: 'De momento no hay exportación a Excel o CSV. Puedes sacar **todos tus datos** con una copia de seguridad (Ajustes → Datos): es un archivo que puedes guardar en Archivos o iCloud Drive y recuperar en cualquier dispositivo.',
    relacionadas: ['copia-guardar'],
  },
  // Accesibilidad.
  {
    id: 'accesibilidad',
    preguntas: ['¿Funciona con VoiceOver?', 'Letra más grande', 'Accesibilidad', 'Lector de pantalla', 'No veo bien los textos'],
    claves: ['voiceover', 'letra', 'grande', 'lector'],
    respuesta: 'Los botones y gráficos de la app tienen descripciones para lectores de pantalla como **VoiceOver**. En **Ajustes → Apariencia** puedes elegir el modo claro u oscuro, que a veces ayuda a leer mejor, y el idioma. En **Efectos** puedes dejar las animaciones al **mínimo** y poner las superficies **sólidas** (más contraste que el cristal).',
    ir: 'ajustes',
    relacionadas: ['modo-oscuro', 'efectos'],
  },
  // Efectos: animaciones y cristal (novedad de la 1.6.5).
  {
    id: 'efectos',
    preguntas: ['¿Cómo quito las animaciones?', 'Me mareo con los movimientos', 'Quitar el efecto cristal', 'Reducir movimiento', 'Poner los fondos sólidos', 'Quitar la transparencia', 'Ahorrar batería'],
    claves: ['animacion', 'animaciones', 'movimiento', 'cristal', 'transparencia', 'efectos', 'bateria', 'solido'],
    respuesta: 'En **Ajustes → Apariencia → Efectos**:\n• **Animaciones**: «Como el móvil» (respeta «Reducir movimiento» de tu iPhone o Android), «Todas» o «Mínimas» (las pantallas aparecen sin moverse).\n• **Superficies**: «Cristal» (translúcidas, con luz de colores detrás) o «Sólidas» (opacas: más contraste y menos trabajo para móviles antiguos).\nSe guarda en este dispositivo.',
    ir: 'ajustes',
    relacionadas: ['modo-oscuro', 'accesibilidad'],
  },
  // Sugerencias para la app.
  {
    id: 'sugerir-mejora',
    preguntas: ['Quiero sugerir una mejora', '¿Cómo pido una función nueva?', 'Tengo una idea para la app', 'Reportar un fallo', 'Contactar con el soporte', 'Enviar comentarios'],
    claves: ['sugerir', 'sugerencia', 'idea', 'soporte', 'contactar', 'reportar'],
    respuesta: 'Puedes proponer ideas o avisar de fallos en el repositorio de la app en GitHub (**sanctus03/Auren_Finance**), en el apartado *Issues*. Si es un fallo de seguridad, usa el aviso privado que explica el archivo SECURITY.md.',
    relacionadas: ['quien-hizo'],
  },
  // Este asistente: dónde está.
  {
    id: 'asistente-donde',
    preguntas: ['¿Dónde está el asistente?', '¿Cómo abro el chat?', '¿Cómo vuelvo a hablar contigo?', 'Abrir el asistente'],
    claves: ['asistente', 'chat'],
    respuesta: 'Me encontrarás en la pestaña **Inicio**: toca la baldosa **Asistente** (está más abajo, junto a **Inversión y mercados**, después de tus cuentas). Es el único sitio desde el que se abre. La conversación no se guarda: se borra al salir de esta pantalla.',
    ir: 'inicio',
    relacionadas: ['que-puedes-hacer'],
  },
]);

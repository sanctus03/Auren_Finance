// =============================================================================
// ASISTENTE · SEGURIDAD, PRIVACIDAD Y COPIAS DE SEGURIDAD
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas sobre seguridad.
export const SEGURIDAD = conTema('seguridad', [
  // Dónde están mis datos.
  {
    id: 'datos-donde',
    preguntas: ['¿Dónde se guardan mis datos?', '¿Mis datos están seguros?', '¿Es segura la app?', '¿Quién puede ver mis datos?', '¿Mandáis mis datos a algún servidor?', '¿Es privada la app?', '¿Vendéis mis datos?'],
    claves: ['seguro', 'privacidad', 'datos', 'servidor'],
    respuesta: 'Se guardan **cifrados** (AES-256) en tu dispositivo y, desde la **2.0**, también en tu cuenta, para tenerlos en todos tus dispositivos. Se cifran **antes de salir** (cifrado de extremo a extremo): ni el servidor ni quien hizo la app pueden leerlos. El servidor solo sabe tu correo, cuándo sincronizas y cuánto ocupa. La app no se conecta a tu banco. Aparte, la pantalla de mercados trae precios públicos sin recibir datos tuyos; para valorar tu cartera solo se envían ISIN o símbolos y la moneda (nunca importes); y la **copia en Dropbox**, si la activas, sube tus datos ya cifrados.', // Respuesta.
    relacionadas: ['codigo-poner', 'cifrado', 'github-publico'],
  },
  // Cifrado.
  {
    id: 'cifrado',
    preguntas: ['¿Están cifrados mis datos?', '¿Qué cifrado usa la app?', '¿Cómo se cifran los datos?', 'Encriptación', '¿Si me roban el móvil pueden ver mis cuentas?'],
    claves: ['cifrado', 'aes', 'encriptar', 'robar'],
    respuesta: 'Todo se guarda cifrado con **AES-256-GCM**. Sin código, la llave es del propio dispositivo y no se puede copiar. Con **código o contraseña**, la llave solo se obtiene con él (se refuerza con 600.000 vueltas de PBKDF2): aunque alguien copiara los archivos del navegador, no podría leer nada. Si te roban el móvil, pon un código para que nadie pueda abrir la app.',
    relacionadas: ['codigo-poner', 'pin-o-contrasena'],
  },
  // Poner código.
  {
    id: 'codigo-poner',
    preguntas: ['¿Cómo pongo un código a la app?', 'Código', 'Contraseña', 'PIN', 'Proteger la app con contraseña', 'Poner PIN', 'Bloquear la app', 'Que nadie abra la app', 'Activar el bloqueo', 'Poner clave', '¿Cómo pongo el código?'],
    claves: ['codigo', 'pin', 'contrasena', 'bloquear', 'proteger'],
    respuesta: 'En **Ajustes → Seguridad y privacidad → Poner código**. Elige un **PIN de 6 cifras** o una **contraseña** (al menos 8 caracteres) y repítelo. Desde entonces la app te lo pedirá al abrirla y tus datos solo se podrán leer con él. Después puedes activar **Face ID** y elegir cuándo se bloquea sola.',
    ir: 'ajustes',
    relacionadas: ['pin-o-contrasena', 'faceid-activar', 'bloqueo-automatico'],
  },
  // PIN o contraseña.
  {
    id: 'pin-o-contrasena',
    preguntas: ['¿Es mejor PIN o contraseña?', '¿Qué es más seguro, PIN o contraseña?', '¿Qué código pongo?', '¿Por qué no me deja poner 123456?', 'Código demasiado fácil'],
    claves: ['pin o contrasena', 'mas seguro', '123456', 'facil'],
    respuesta: 'Una **contraseña de 10 o más caracteres** es más segura: un PIN de 6 cifras tiene un millón de combinaciones y, si alguien copiara los archivos de tu móvil, podría probarlas todas con un ordenador potente. Con un PIN también estás bien protegido en el día a día (hay esperas tras 5 fallos). La app no deja usar códigos muy fáciles como 000000, 123456 o 121212.',
    relacionadas: ['codigo-poner', 'intentos-fallidos'],
  },
  // Cambiar o quitar código.
  {
    id: 'codigo-cambiar',
    preguntas: ['¿Cómo cambio el código?', 'Quitar el código', 'Cambiar el PIN', 'Desactivar la contraseña', 'Cambiar de PIN a contraseña', 'Ya no quiero código'],
    claves: ['cambiar codigo', 'quitar codigo', 'desactivar'],
    respuesta: 'En **Ajustes → Seguridad y privacidad** tienes **Cambiar código** y **Quitar código**. Los dos piden primero el código actual. Al cambiarlo puedes pasar de PIN a contraseña o al revés. Si lo quitas, tus datos siguen cifrados con una llave del dispositivo, pero cualquiera con tu móvil desbloqueado podrá abrir la app.',
    ir: 'ajustes',
    relacionadas: ['codigo-poner', 'codigo-olvidado'],
  },
  // Código olvidado.
  {
    id: 'codigo-olvidado',
    preguntas: ['He olvidado el código', 'No recuerdo mi contraseña', 'No me acuerdo del PIN', 'No me acuerdo de la contraseña', 'Olvidé el PIN', 'No puedo entrar en la app', '¿Cómo recupero el código?', 'Me he quedado fuera de la app', '¿Y si lo olvido?', '¿Y si se me olvida?'],
    claves: ['olvidado', 'olvide', 'no recuerdo', 'no puedo entrar'],
    respuesta: 'Tus datos están cifrados con tu código, así que **nadie puede saltárselo**, tampoco la app. Si usas **Face ID**, prueba con él. Si no, la única salida es **¿Has olvidado el código?** en la pantalla de bloqueo: borra los datos de este dispositivo y después puedes **recuperar una copia de seguridad** (con la contraseña de esa copia). Por eso conviene guardar copias de vez en cuando.',
    relacionadas: ['copia-recuperar', 'copia-guardar'],
  },
  // Face ID: activar.
  {
    id: 'faceid-activar',
    preguntas: ['¿Cómo activo Face ID?', 'Desbloquear con la cara', 'Usar la huella', 'Activar Touch ID', 'Entrar con Face ID', 'Desbloquear con Face ID o huella'],
    claves: ['faceid', 'face id', 'huella', 'touch id'],
    respuesta: 'Primero pon un código (**Ajustes → Seguridad y privacidad → Poner código**). Después activa **Desbloquear con Face ID o huella** en ese mismo apartado y confirma con tu cara. Desde entonces, **Face ID salta solo al abrir la app** (y cada vez que vuelves a ella bloqueada); si lo cancelas, queda el botón para reintentarlo y siempre puedes usar el código. Necesita **iOS 18 o superior**.',
    ir: 'ajustes',
    relacionadas: ['faceid-no-funciona', 'codigo-poner'],
  },
  // Face ID no funciona.
  {
    id: 'faceid-no-funciona',
    preguntas: ['Face ID no funciona', 'No me sale la opción de Face ID', 'Face ID no aparece', 'Error al activar Face ID', 'La huella no va', 'Face ID no salta al abrir'],
    claves: ['faceid', 'no funciona', 'no aparece'],
    respuesta: 'Revisa esto:\n• Tienes **iOS 18 o superior** (Ajustes del iPhone → General → Información).\n• Has puesto antes un **código** en la app.\n• Abres la app desde el **icono de la pantalla de inicio** (o desde Safari), no desde otra app.\n• Face ID está activado para Safari y las contraseñas en los Ajustes del iPhone.\nSi aun así falla, usa el código: tus datos siguen protegidos igual.',
    relacionadas: ['faceid-activar', 'codigo-poner'],
  },
  // Bloqueo automático.
  {
    id: 'bloqueo-automatico',
    preguntas: ['¿Cuándo se bloquea la app?', 'Bloqueo automático', 'La app se bloquea cada vez que salgo', 'Que no se bloquee tan rápido', 'Cambiar el tiempo de bloqueo', 'Bloquear ahora'],
    claves: ['bloqueo automatico', 'tiempo', 'minutos', 'bloquear ahora'],
    respuesta: 'En **Ajustes → Seguridad y privacidad** eliges cuándo se bloquea al salir de la app: **al momento** o tras **1, 5 o 15 minutos** fuera. También tienes **Bloquear ahora**. Mientras estás fuera, una cortina tapa tus saldos en el selector de apps del móvil.',
    ir: 'ajustes',
    relacionadas: ['codigo-poner', 'cortina'],
  },
  // Cortina.
  {
    id: 'cortina',
    preguntas: ['¿Por qué se tapa la app al cambiar de app?', 'Pantalla tapada en el selector de apps', 'Se ve el logo al salir de la app', 'Ocultar saldos en la multitarea'],
    claves: ['cortina', 'tapa', 'multitarea', 'selector'],
    respuesta: 'Es una protección: si tienes código, al salir de la app una **cortina** con el logo tapa la pantalla para que la vista previa del selector de apps no muestre tus saldos. Al volver se quita sola (o aparece el bloqueo si ha pasado el tiempo elegido).',
    relacionadas: ['bloqueo-automatico'],
  },
  // Intentos fallidos.
  {
    id: 'intentos-fallidos',
    preguntas: ['¿Por qué tengo que esperar para poner el código?', 'Demasiados intentos', 'Me he equivocado muchas veces con el PIN', 'Cuenta atrás en la pantalla de bloqueo'],
    claves: ['intentos', 'esperar', 'cuenta atras'],
    respuesta: 'Tras **5 códigos incorrectos** hay que esperar antes de volver a probar: 30 segundos, luego 1 minuto, 5 minutos y después 15 minutos por intento. Así nadie puede probar códigos sin parar. Al acertar, el contador vuelve a cero.',
    relacionadas: ['codigo-olvidado'],
  },
  // Guardar copia.
  {
    id: 'copia-guardar',
    preguntas: ['¿Cómo hago una copia de seguridad?', 'Guardar mis datos', 'Exportar mis datos', 'Backup', 'Hacer copia', 'Guardar copia en iCloud', 'No quiero perder mis datos'],
    claves: ['copia', 'backup', 'icloud', 'guardar'],
    respuesta: 'En **Ajustes → Datos → Copia de seguridad → Guardar copia cifrada**. Elige una **contraseña** (mínimo 8 caracteres) y se crea un archivo con todo: cuentas, movimientos, plan, reparto, categorías y ajustes, **cifrado**. En el iPhone se abre **Compartir**: elige **Guardar en Archivos** (por ejemplo, en iCloud Drive). Hazlo de vez en cuando, o activa la **copia automática en Dropbox** para que se haga sola.',
    ir: 'ajustes',
    relacionadas: ['copia-automatica', 'copia-recuperar', 'copia-contrasena-olvidada', 'cambiar-movil'],
  },
  // Copia automática en Dropbox.
  {
    id: 'copia-automatica',
    preguntas: ['¿Se puede hacer la copia automática?', 'Copia automática en Dropbox', 'Conectar Dropbox', '¿Cómo activo la copia en Dropbox?', 'Que la copia se haga sola', 'Desconectar Dropbox'],
    claves: ['dropbox', 'automatica', 'sola'],
    respuesta: 'En **Ajustes → Datos → Copia de seguridad → Conectar Dropbox**. Eliges la **contraseña** de las copias, inicias sesión en Dropbox y vuelves a la app. Desde entonces, unos segundos después de cada cambio la app sube sola una copia **cifrada** a la carpeta **Aplicaciones/Auren Finance** de tu Dropbox (una por día y se guardan las 7 últimas). Dropbox no puede leerla y la app solo ve su propia carpeta. En el iPhone la copia se sube mientras la app está abierta. Para recuperarla: **Recuperar desde Dropbox**.',
    ir: 'ajustes',
    relacionadas: ['copia-guardar', 'cambiar-movil'],
  },
  // Recuperar copia.
  {
    id: 'copia-recuperar',
    preguntas: ['¿Cómo recupero una copia de seguridad?', 'Restaurar mis datos', 'Cargar una copia', 'Importar copia de seguridad', 'Recuperar mis datos'],
    claves: ['recuperar', 'restaurar'],
    respuesta: 'En **Ajustes → Datos → Copia de seguridad → Recuperar una copia**. Elige el archivo, escribe su contraseña y confirma. **Ojo**: la copia **sustituye** los datos que tengas ahora en este dispositivo. Las copias antiguas sin cifrar también se pueden recuperar.',
    ir: 'ajustes',
    relacionadas: ['copia-guardar', 'copia-error'],
  },
  // Contraseña de la copia olvidada.
  {
    id: 'copia-contrasena-olvidada',
    preguntas: ['He olvidado la contraseña de la copia', 'No recuerdo la contraseña del backup', 'No puedo abrir mi copia de seguridad', 'Contraseña de la copia incorrecta'],
    claves: ['contrasena copia', 'olvidado copia'],
    respuesta: 'Sin la contraseña, **nadie puede abrir esa copia** (ni la app, ni nadie): no existe llave maestra. Prueba las contraseñas que sueles usar, con cuidado con mayúsculas y espacios. Si no la recuerdas, haz una **copia nueva** con una contraseña que guardes en un sitio seguro (por ejemplo, el gestor de contraseñas del iPhone).',
    relacionadas: ['copia-guardar'],
  },
  // Cambiar de móvil.
  {
    id: 'cambiar-movil',
    preguntas: ['Voy a cambiar de móvil', '¿Cómo paso mis datos a otro iPhone?', 'Móvil nuevo', 'Pasar la app a otro teléfono', 'Migrar mis datos', 'He cambiado de móvil y no están mis datos'],
    claves: ['cambiar de movil', 'movil nuevo', 'otro iphone', 'migrar'],
    respuesta: 'Instala la app en el móvil nuevo desde Safari (**Compartir → Añadir a pantalla de inicio**) y **entra con tu cuenta**: tus datos bajan solos. Antes, en el móvil viejo, mira en **Ajustes → Sincronización** que ponga que todo está subido. Si no usas cuenta, guarda una **copia cifrada** y recupérala en el nuevo.',
    relacionadas: ['sincronizar', 'copia-guardar', 'copia-automatica', 'instalar-iphone'],
  },
  // GitHub público.
  {
    id: 'github-publico',
    preguntas: ['El código de la app es público, ¿es peligroso?', '¿Alguien puede ver mis datos en GitHub?', 'Repositorio público', '¿Pueden hackear la app?', '¿Pueden modificar la app?'],
    claves: ['github', 'repositorio', 'hackear', 'codigo publico'],
    respuesta: 'En GitHub solo está el **código** de la app, nunca tus datos (viven cifrados en tu dispositivo y en tu cuenta). Que el código sea público no expone nada tuyo, y nadie puede cambiar la app sin permiso del dueño del repositorio. Además, la app tiene una política de seguridad que impide ejecutar código de otros sitios o enviar datos a otros servidores que no sean el de tu cuenta y, si la activas, Dropbox.',
    relacionadas: ['datos-donde', 'cifrado'],
  },
  // Privacidad de mercados.
  {
    id: 'mercados-privacidad',
    preguntas: ['¿TradingView ve mis datos?', '¿La pantalla de mercados es segura?', '¿Qué datos se envían al ver los mercados?'],
    claves: ['tradingview', 'mercados seguro'],
    respuesta: 'La pantalla de mercados muestra un recuadro de **TradingView** totalmente aislado: es otra web que no puede leer nada de la app y solo recibe la lista de valores (la misma para todo el mundo). No sabe desde qué página se le llama ni recibe tus cuentas.',
    relacionadas: ['mercados-pantalla', 'datos-donde'],
  },
  // Borrar datos del navegador.
  {
    id: 'borrar-historial-safari',
    preguntas: ['Si borro el historial de Safari, ¿pierdo mis datos?', 'Borrar datos de Safari', 'Limpiar caché del navegador', 'Si borro el icono, ¿se borran los datos?'],
    claves: ['historial', 'safari', 'cache', 'borrar icono'],
    respuesta: '**Cuidado**: si borras el icono de la app de la pantalla de inicio, se borran sus datos de ese móvil. Borrar los **datos de sitios web** de Safari también puede borrarlos, sobre todo si usas la app desde Safari en vez de desde el icono. Antes de hacer cualquiera de las dos cosas, guarda una **copia de seguridad**.',
    relacionadas: ['copia-guardar', 'datos-perdidos'],
  },
]);

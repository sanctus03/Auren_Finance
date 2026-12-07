# Asistente (chat de dudas)

Novedad de la versión 1.6. Un chat para preguntar dudas sobre **tus números**, **cómo usar la app** y temas de **ahorro, inversión, impuestos (España) y seguridad**. Se abre **solo desde Inicio**, con la tarjeta **Asistente** (no está en Ajustes).

## Cómo funciona

- **Sin internet y sin inteligencia artificial externa.** Todo pasa en el móvil: la pregunta no sale del dispositivo y la política de seguridad de la web (CSP) no cambia.
- Las respuestas salen de una **base de conocimiento** (unas 220 respuestas con más de 1.200 formas de preguntarlas) y de **tus propios datos**, calculados con las mismas funciones que usan las pantallas (así las cifras coinciden).
- **Nunca se queda colgado**: si no está seguro, responde y ofrece alternativas; si no entiende nada, no se inventa la respuesta y propone preguntas parecidas o los temas principales.
- La conversación **no se guarda**: se borra al salir de la pantalla.
- Las respuestas están en español. En inglés, la pantalla avisa de ello.

### El buscador (`buscador.ts`, `texto.ts`, `sinonimos.ts`)

1. **Limpia la pregunta**: minúsculas, sin tildes ni signos, letras repetidas de más ("holaaa"), abreviaturas de chat ("q", "xq", "tb"...) y palabras vacías ("el", "de", "por"...).
2. **Raíz de cada palabra** ("gastado", "gastos" → "gast") y **sinónimos** ("pasta", "dinero", "pelas" → lo mismo).
3. **Faltas de ortografía**: acepta 1 letra mal en palabras cortas y 2 en largas ("pngo" → "pongo"), y palabras a medias ("invers" → "inversión").
4. **Nota de cada entrada**: cuánto de la pregunta cubre (pesando más las palabras raras, que dicen más) y cuánto de la forma de preguntar de la entrada. Las **palabras clave** suman aparte y una **frase exacta** gana siempre.
5. **Desempates**: "¿qué es...?" prefiere las explicaciones; "mi/mis/llevo/tengo" prefiere las respuestas con tus datos.

### Seguridad de la respuesta (`asistente.ts`)

| Nota | Qué hace |
| --- | --- |
| Alta (≥ 0,55) | Responde y propone preguntas relacionadas. |
| Media (≥ 0,36) | Responde con "Creo que preguntas por esto:" y ofrece alternativas. |
| Baja | No responde: propone las preguntas más parecidas o los temas principales. |

### Números y preguntas encadenadas

- Si la pregunta trae números ("¿cuánto IRPF pago si gano 10.000 €?", "200 € al mes al 7 % 30 años"), sus **unidades** (%, años, meses, al mes, €) eligen la **calculadora**.
- Con impuestos, si hablas de **sueldo, nómina o bruto** («¿cuánto IRPF pago con un sueldo de 30.000 €?», «1.800 € brutos al mes en 14 pagas») usa la calculadora del **sueldo** (`src/features/impuestos/irpfSueldo.ts`); si hablas de bolsa, intereses o ventas, la del **ahorro**.
- **Preguntas cortas encadenadas**: "¿y en qué?" o "¿y el mes pasado?" se entienden con la anterior.
- **Seguir con una calculadora**: tras un cálculo, "¿y si gano 60.000?", "¿y a 20 años?" o "¿y al 4 %?" repiten la misma calculadora con los números nuevos (en el interés compuesto y los objetivos se mantienen los demás números de antes).

## Qué sabe responder

| Tema | Archivo | Ejemplos |
| --- | --- | --- |
| Tus datos | `conocimiento/tusDatos.ts` | Cuánto puedes gastar hoy, en qué gastas más, cuánto dinero tienes, gastos fijos que quedan, intereses, inversiones, comparación con el mes pasado, resumen general. |
| Calculadoras | `conocimiento/tusDatos.ts` | IRPF del ahorro por tramos, IRPF y sueldo neto de un sueldo bruto (al año o al mes, con 12 o 14 pagas), interés compuesto, cuánto apartar para un objetivo, porcentajes, años para duplicar el dinero. |
| Charla | `conocimiento/charla.ts` | Saludos, gracias, qué puedes hacer, fecha de hoy, preguntas fuera de tema. |
| La app | `conocimiento/app.ts`, `cuentas.ts`, `movimientos.ts`, `plan.ts` | Primeros pasos, instalar en iPhone o Android, idioma, modo oscuro, cuentas, gastos, ingresos, categorías, extracto del banco, reparto. |
| Seguridad | `conocimiento/seguridad.ts` | Código, Face ID, cifrado, copia de seguridad. |
| Problemas | `conocimiento/problemas.ts` | La app no carga, datos borrados, cifras que no cuadran. |
| Finanzas | `conocimiento/finanzas.ts` | Fondo de emergencia, presupuesto, deudas, hipoteca, inflación, TAE. |
| Inversión | `conocimiento/inversion.ts` | Fondos indexados, ETF, acciones, bróker, riesgo, cripto, pantalla de mercados. |
| Impuestos | `conocimiento/impuestos.ts` | Qué es el IRPF, tramos de la base general y del ahorro, tipo marginal, mínimo personal, retenciones, modelo 145, deducciones (donativos, maternidad, familia numerosa, vivienda), conjunta o individual, IVA, impuestos al comprar o vender una vivienda, herencias, patrimonio, modelo 720. |
| La renta | `conocimiento/renta.ts` | Cómo hacer la declaración paso a paso, cómo entrar (Cl@ve, referencia), plazos, quién está obligado, revisar el borrador, pagar en dos plazos, devoluciones, corregir la renta, fuera de plazo, modelos de Hacienda, autónomos, paro, pensiones, Bizum, efectivo, Wallapop, lotería. |
| Impuestos de lo invertido | `conocimiento/impuestosInversion.ts` | Fondos (traspasos), ETF, dividendos extranjeros (W-8BEN, doble imposición), criptomonedas (modelo 721), Letras del Tesoro, bróker extranjero, productos con ventajas (SIALP, PIAS). |

Muchas respuestas llevan un botón **"Ir a..."** a la pantalla de la que hablan (`destinos.ts`). Las pestañas cierran el chat; los formularios se abren encima y, al cerrarlos, vuelves a la conversación.

## Cómo añadir una pregunta

1. Busca el archivo del tema en `conocimiento/`.
2. Añade una entrada con un `id` único, varias formas de preguntar en `preguntas` (la primera es la que se ve como sugerencia), la `respuesta` (lo importante entre `**dobles asteriscos**` sale en negrita) y, si quieres, `claves`, `ir` y `relacionadas`.
3. Pasa las pruebas (`npx jest src/features/asistente`): comprueban, entre otras cosas, que **cada forma de preguntar de la base lleva a su propia respuesta**. Si una choca con otra entrada, cámbiala o añade una clave.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `PantallaAsistente.tsx` | El chat (ruta `/asistente`): mensajes, sugerencias para tocar y caja para escribir (máximo 500 caracteres). |
| `BurbujaMensaje.tsx` | Cada mensaje, con sus negritas y el botón "Ir a...". |
| `TarjetaAccesoAsistente.tsx` | La tarjeta de Inicio que abre el chat (también se ve sin cuentas, para ayudar a empezar). |
| `asistente.ts` | Responde: busca, elige calculadora, entiende preguntas encadenadas y decide qué hacer según la nota. |
| `buscador.ts` | Índice de búsqueda y nota de cada entrada. |
| `texto.ts` | Limpieza del texto, raíces, palabras vacías y distancia entre palabras (faltas). |
| `sinonimos.ts` | Grupos de sinónimos. |
| `calculadoras.ts` | Lee los números de la pregunta y hace los cálculos. |
| `respuestas.ts` | Respuestas con tus datos (usa los cálculos de Resumen, Cuentas, Plan e Inversión). |
| `destinos.ts` | Texto y ruta de los botones "Ir a...". |
| `formatoMensaje.ts` | Parte el texto en trozos normales y en negrita. |
| `tipos.ts` | Tipos del asistente. |
| `conocimiento/` | La base de conocimiento, un archivo por tema (`index.ts` las junta, `crear.ts` añade el tema a cada entrada). |
| `asistente.test.ts` | Pruebas automáticas. |

## Aspecto (desde la 1.7.6)

Burbujas al estilo de un chat moderno con los colores de la marca: la del usuario, color de la marca con texto blanco; la del asistente, superficie `elevada`; ambas con esquinas de 20 px y la «cola» de 6 px. Las sugerencias son cápsulas teñidas, la barra de escribir es de cristal (`vidrio`) y el botón de enviar es un círculo liso de la marca. Sin brillos.

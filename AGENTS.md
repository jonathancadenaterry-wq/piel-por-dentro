# AGENTS.md — «Tu piel por dentro» (nombre provisional)

## Qué es
Una **maqueta 3D interactiva** de un corte de piel para un spa de estética facial
en Ecuador. La esteticista la muestra en su celular o tablet mientras ella misma
le explica al paciente. Por eso **la app no lleva textos explicativos, ni narración,
ni reproducción automática**: solo la maqueta, que se gira para verla desde
distintos ángulos, y un selector para cambiar de un paso a otro de la formación
de la espinilla.

Lo poco de texto que haya (nombres de pasos y botones) va en **español**.

## Decisiones técnicas (no cambiarlas sin preguntar)
- **App web instalable (PWA)** que funcione en Android y iPhone desde el navegador
  y se pueda "Agregar a la pantalla de inicio". No es app de tienda.
- **Vite + JavaScript + Three.js**, todo instalado con npm y empaquetado.
  Nada se carga desde internet al usarla (sin CDN, sin fuentes de Google en línea).
- **Debe funcionar sin internet** después de la primera visita (service worker).
  La zona tiene cortes de luz e internet inestable.
- Publicación en **GitHub Pages** con GitHub Actions (cuidar el `base` de Vite).
- **Sin modelos 3D descargados**: todo se construye con geometría de Three.js
  (LatheGeometry, TubeGeometry, CapsuleGeometry, esferas deformadas, etc.).
- Debe ir fluido en un Android de gama media: `pixelRatio` máximo 2,
  pocas luces, sombras suaves y baratas, meta 60 fps (mínimo aceptable 30).
- Funciona en vertical y horizontal.

## Estilo visual: maqueta anatómica de aula (inspiración, no copia)
Desde la Corrida 3 (1-dic-2026) la maqueta se ve como una **maqueta anatómica de piel de aula**, de las
de resina pintada que se usan en los colegios. No se copia ningún producto: ni su forma exacta, ni
letras, números o marcas. Es un bloque de piel cortado igual que una tajada de pastel, sobre un fondo de
cielo celeste claro degradado. Meta: que sea **fiel a la realidad**, porque la usa una profesional de la
estética con sus pacientes; los detalles importantes se exageran un poco para que se vean en el celular.
(El estilo «plastilina, colores pastel» de antes ya no vale.)
- **Colores de código escolar:** dermis beige mate y apagado (color carne, no rosa); arterias rojas,
  venas azules, nervios amarillos, grasa amarillo intenso; contraste claro entre el fondo y las
  estructuras.
- **Superficie:** color piel, con una red de líneas finas que forman polígonos, y pelos cortos marrón
  oscuro, de grosor medio, cada uno saliendo de su propio folículo.
- **Epidermis:** banda que sigue las ondas (papilas) de la dermis. Desde la Corrida 6 (2-dic-2026), en
  las caras cortadas muestra 4 franjas, de arriba abajo: **capa córnea** (láminas finas y planas, del
  color de la superficie), **capa granulosa** (franja delgada más clara, con granitos oscuros), **capa
  espinosa** (la más gruesa, azul verdoso pálido, con células en forma de polígonos) y **capa basal**
  (una sola fila de células altas y más oscuras, sobre las ondas de la dermis). Sin capa lúcida: la piel
  de la cara no la tiene.
- **Dermis:** fibras finas en varias direcciones; vasos en dos pisos (bajo la epidermis y cerca de la
  grasa), arteria y vena en pareja, un asa roja en cada papila y puntitos rojos y azules de vasos
  cortados en las caras del corte; árbol fino de nervios amarillos; **glándula sudorípara** (ovillo
  blanco en la dermis profunda, con un conducto que sube a su propio poro); **corpúsculos del tacto** (uno
  grande y ovalado, cortado, con capas como de cebolla, y otros pequeños en las papilas).
- **Hipodermis:** lóbulos de grasa amarillo intenso separados por tabiques, con vasos rojos y azules.
- **Folículo** abierto a lo largo, con su pared en capas visible. En piel sana es un canal angosto en
  forma de embudo, más ancho arriba junto al poro y angosto hacia el bulbo, con el pelo recto que nace del
  bulbo y sale por el poro. **Glándula sebácea:** racimo de lóbulos pegado a la pared del folículo en su
  tercio de arriba, con un conducto corto que se abre dentro del canal, toda dentro de la dermis.
  **Músculo erector del pelo:** banda roja con rayitas, en diagonal, desde el folículo hasta debajo de la
  epidermis, pasando por debajo de la glándula.
- **Sebo:** amarillo y brillante. **Células muertas:** escamitas blanquecinas de la pared del canal.
  **Tapón:** crema amarillento, compacto y en capas.
- **Bacterias:** bastoncitos diminutos de color morado, siempre dentro del tapón, nunca sueltos en la
  dermis.
- **Defensas (glóbulos blancos):** bolitas blancas sueltas que salen de los vasos hacia la grieta.
- **Pus:** bolsa amarillo cremosa en la parte alta del folículo, claramente distinta del tapón crema.
- **Inflamación:** zona roja e hinchada alrededor del folículo roto; los vasos cercanos, más rojos y
  gruesos.
- **Corte en escalones** (desde la Corrida 6), en el extremo derecho del bloque, de adelante hacia atrás:
  nivel alto con la superficie entera; escalón del medio sin capa córnea ni granulosa (arriba se ve la
  espinosa); escalón bajo sin epidermis, donde se ve la superficie de la dermis con sus papilas en filas,
  algunas con su asa roja. En las caras verticales de los escalones se ven las 4 franjas de la epidermis.
- **Base** (desde la Corrida 6): plataforma rectangular blanca mate, un poco más grande que el bloque,
  baja y con bordes biselados, que gira con la maqueta. Sin letras, números ni marcas.
- **Rendimiento:** las fibras, los vasos finos y la red de la superficie van como textura pintada
  (canvas o shader), no como piezas 3D; piezas 3D solo para lo grande (troncos de vasos y nervios, ovillo
  de la glándula, corpúsculo grande, músculo, lóbulos de grasa).

Materiales: `MeshPhysicalMaterial` mate (algo de sheen); el sebo y el pus con clearcoat brillante.
Iluminación suave: HemisphereLight (cielo celeste, suelo cálido) + una luz direccional con sombra suave +
`RoomEnvironment` para reflejos. Tone mapping ACES.

## Pantalla (una sola)
- La maqueta ocupa toda la pantalla.
- **Girar la vista**: un dedo gira la maqueta; dos dedos acercan o alejan.
  Limitar el giro para no ver por debajo del bloque ni perderse.
- Botón **«Vista inicial»** (y doble toque) para volver al ángulo de partida.
- **Selector de pasos** abajo: botones ◀ y ▶ más una fila de botones numerados
  (1 a 4) para saltar directo a cualquier paso.
- Arriba, el **nombre del paso** en letras grandes en blanco (si no cabe en el
  ancho del celular, 390 px, va en dos líneas), letra redondeada
  muy gruesa (fuente instalada con @fontsource, por ejemplo Fredoka o Nunito Black),
  con sombra oscura suave.
- Interruptor **«Nombres»** (apagado por defecto) que muestra etiquetas fuera del bloque,
  cada una con su línea: Epidermis, Dermis, Hipodermis (grasa), Poro, Folículo, Pelo,
  Glándula sebácea, Músculo erector del pelo, Vasos sanguíneos, Nervios, Glándula
  sudorípara y Corpúsculos del tacto, más los nombres del proceso de cada paso (Sebo,
  Células muertas, Bacterias, Espinilla, Ruptura del folículo, Inflamación, Pus y Punto
  negro). Desde la Corrida 6, en el paso 1 y con «Enfoque» apagado, también Capa córnea,
  Capa granulosa, Capa espinosa, Capa basal y Papilas de la dermis, señalando los
  escalones. Cada nombre queda en el mismo lugar en todos los pasos; las líneas son rectas
  (horizontales o verticales), no se encima ninguna y no tapan el título ni los botones.
  Sirve para que la esteticista señale.
- Interruptor **«Enfoque»** (apagado al abrir la app), junto a «Vista inicial» y
  «Nombres»: acerca la cámara de forma suave al folículo principal y sus alrededores, con el
  folículo del punto negro dentro del encuadre, y deja solo los nombres Folículo, Glándula
  sebácea, Poro, Pelo y los del proceso de ese paso. «Vista inicial» vuelve al encuadre del
  modo que esté activo.
- Al cambiar de paso, la maqueta pasa de un estado al otro con una animación
  suave de 1,5 a 2,5 segundos. Ir hacia atrás deshace el cambio.
  **El ángulo de cámara se mantiene** donde lo dejó la persona (no mover la cámara
  sola al cambiar de paso).

## Pasos de la maqueta (nombre — qué debe verse)
Definir los pasos en **un solo archivo** `src/contenido/pasos.js` (nombre y estado
de cada pieza), para poder cambiar nombres u orden sin tocar el resto del código.

Son **4 pasos** (decisión de la esteticista y de Jonathan, 1-dic-2026; antes eran 9):

1. **PIEL SANA** — Folículo limpio, con su pelo; la glándula sebácea, unida al canal por un conducto corto, deja un hilo fino de sebo junto al pelo, dentro del canal.
2. **SEBO Y CÉLULAS MUERTAS** — La glándula crece y el sebo llena el canal; escamitas blanquecinas de la pared se mezclan con el sebo y forman en la salida un tapón color crema amarillento; el canal empieza a ensancharse debajo. Por fuera, apenas un puntito de sebo en el poro, sin bulto.
3. **PROLIFERACIÓN BACTERIANA** — El folículo, dilatado como un quiste, está lleno de un tapón compacto en capas, con el pelo atrapado dentro (recto y unido a su bulbo); en el tapón se multiplican muchísimas bacterias (bastoncitos morados), nunca fuera de él. La glándula se achica. El poro queda cerrado. Por fuera, la espinilla: un bultito blanco cremoso, más alto y de color claramente distinto al de la piel, sin rojo.
4. **RUPTURA E INFLAMACIÓN** — La pared del folículo se rompe y el contenido sale a la dermis; alrededor, una zona roja e hinchada, con los vasos cercanos más rojos y gruesos; llegan defensas (glóbulos blancos) desde los vasos hacia la grieta, y en la parte alta del folículo se forma una bolsa de pus amarillo cremoso, distinta del tapón crema de abajo. Por fuera, un bulto rojo redondeado con el centro amarillo blanquecino y un halo rojo.

En los 4 pasos, el pelo del folículo principal es recto o apenas inclinado (nunca en «S» ni en zigzag), nace del bulbo y sube por el canal; la glándula sebácea sigue pegada al folículo.

**Punto negro en un folículo vecino:** junto al folículo principal hay un segundo
folículo, más chico, con su propio pelo y su glándula sebácea unida por un conducto.
Desde el paso 2 tiene el poro abierto y ensanchado y un tapón color crema amarillento
cuya punta, la que toca el aire, es negra o marrón oscuro (comedón abierto). Queda
igual en los pasos 3 y 4, sin inflamarse.

## Forma de trabajo
- Trabajar por fases y terminar cada una funcionando antes de la siguiente:
  1. Maqueta 3D de la piel sana + giro, zoom y «Vista inicial».
  2. Los pasos con el selector y las animaciones entre pasos.
  3. Interruptor «Nombres».
  4. PWA sin internet + publicación en GitHub Pages.
- Código ordenado en módulos (`escena/`, `piezas/`, `pasos/`, `ui/`, `contenido/`),
  comentarios en español.
- Antes de dar una fase por terminada: `npm run build` sin errores y probar en
  vista de celular. Explicar en español qué cambió y cómo probarlo.
- Si algo del pedido no se puede lograr bien en 3D en tiempo real, decirlo y
  proponer la alternativa más cercana en vez de inventar.

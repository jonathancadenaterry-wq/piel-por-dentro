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

## Estilo visual (inspiración, no copia)
Ilustración médica 3D tipo **plastilina / arcilla suave**, colores pastel, como un
bloque de piel cortado igual que una tajada de pastel:
- Fondo: cielo celeste claro degradado sobre la superficie de la piel.
- Superficie de la piel color durazno con algunos pelos oscuros, finos y curvos.
- **Epidermis**: banda color durazno con patrón de células poligonales
  (textura generada por código tipo Voronoi, sin imágenes externas).
- **Dermis**: rosado pálido, con vasos sanguíneos en forma de tubos ramificados
  (arterias rojas, venas azules) y pequeñas gotitas de grasa.
- **Hipodermis**: lóbulos de grasa amarillos redondeados en la parte inferior.
- **Folículo piloso** abierto por la mitad (se ve su interior), con el pelo marrón
  oscuro y su raíz clara; **glándula sebácea** lobulada pegada al folículo.
- **Sebo**: gotas color crema-amarillo, brillantes y gelatinosas.
- **Células muertas**: escamas planas color crema con núcleo naranja.
- **Bacterias**: cápsulas beige alargadas que se mueven un poco.
- **Glóbulos blancos**: esferas celeste pálido con superficie abultada.
- **Pus**: masa crema blanquecina.
- **Inflamación**: el tejido alrededor se vuelve rosado-rojo y se hincha.

Materiales: `MeshPhysicalMaterial` mate y suave (roughness 0.55–0.7, algo de sheen);
el sebo y el pus con clearcoat brillante. Iluminación suave: HemisphereLight
(cielo celeste, suelo cálido) + una luz direccional con sombra suave +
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
- Interruptor **«Nombres»** (apagado por defecto) que muestra etiquetas flotantes
  de las partes: epidermis, dermis, hipodermis, poro, folículo, pelo,
  glándula sebácea, vasos sanguíneos, grasa. Sirve para que la esteticista señale.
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
3. **PROLIFERACIÓN BACTERIANA** — El folículo, dilatado como un quiste, está lleno de un tapón compacto en capas, con el pelo atrapado dentro; en el tapón se multiplican muchísimas bacterias (bastoncitos morados), nunca fuera de él. La glándula se achica. Por fuera, un bultito del color de la piel con un puntito blanquecino al centro: la espinilla.
4. **RUPTURA E INFLAMACIÓN** — La pared del folículo se rompe y el contenido sale a la dermis; alrededor, una zona roja e hinchada, con los vasos cercanos más rojos y gruesos; llegan defensas (glóbulos blancos) desde los vasos hacia la grieta, y en la parte alta del folículo se forma una bolsa de pus. Por fuera, un bulto rojo redondeado con el centro amarillo blanquecino y un halo rojo.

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

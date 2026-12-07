# Oficina Digital

Supervisa a tu empleado digital y descubre cómo mejorarlo.

Oficina Digital es un complemento para los clientes de **Horizonts**: una oficina en 3D donde el empleado digital
trabaja durante una campaña de 400 llamadas, muestra cómo va y, al terminar, le dice al cliente qué mejorar.

## Cómo abrirlo

Haz doble clic en `index.html`. No hay que instalar nada ni tener internet:
Three.js y la tipografía vienen dentro de la carpeta.

## Qué mirar

1. **La oficina.** Es una sala amplia (13 x 9). Arrastra para girarla y usa la rueda (o pellizca en celular) para acercar: el zoom va hacia donde apunta el mouse. Para moverte de lado, hacia arriba o hacia abajo, activa «✋ Mover» y arrastra con la mano, o arrastra con clic derecho, con Shift o con las flechas del teclado (en celular, arrastra con dos dedos). La rueda acerca hacia lo que está bajo el mouse, también en las paredes, y con doble clic la cámara se acerca a ese punto (por ejemplo, al retrato o a la cafetera). «Vista inicial» vuelve a la cámara de siempre.
2. **Personalizar.** Cambia el nombre, el color del botcito, el nombre de la empresa y el logo. Todo cambia en vivo.
3. **Simular campaña.** El botcito se despierta, se sienta y la campaña de 400 llamadas corre sola: se encienden las lucecitas de la mini tablet del escritorio y el dashboard de la pared sube en vivo.
   Mientras trabaja se levanta a hacer su día a día: le sirve comida al gato y lo acaricia, toma café, hace una pausa activa con pesas y sentadillas, y riega la plantita.
4. **El muro de resultados.** Al costado derecho del escritorio, a su misma altura, hay una fila recta de tubos de vidrio, paralela a la pared del fondo y bien separados: ningún tubo tapa a otro ni al escritorio, y el gimnasio sigue en su lugar. La sala está ordenada por zonas: café y escritorio al fondo con el logo, el tablero de meta y el dashboard en la pared, gimnasio adelante a la izquierda, los tubos al centro, y la cama, la planta y el rincón del gato a la derecha. Cada llamada que termina sale de la tablet como una bolita y cae en el tubo de su resultado: una bolita es una llamada, y cada resultado tiene su color (el mismo en la tablet): gris no contestó, naranja buzón, violeta no es titular, rojo cortada, azul volver a llamar, rosado no interesado y verde aceptó. Así se ve de un vistazo dónde se pierden las llamadas (sin contacto: no contestó, buzón; contestaron: no es titular, cortada, volver a llamar, no interesado). Las aceptaciones van a un tablero de meta, colgado en la pared del fondo, con un hueco por cada una de las 24: se ve cuántos faltan. Toca un tubo o su número para ver esas llamadas en la tablet.
   En la campaña de mañana, un anillo blanco en cada tubo marca la altura que tuvo hoy, y el tablero dice cuántas hubo ayer.
5. **El dashboard.** Tiene dos versiones del mismo tablero, con el mismo estilo negro y verde de la sala:
   - **En la pared** (se lee de lejos): las aceptaciones contra la meta en grande, con el porcentaje y una marca blanca de la campaña anterior; una dona con el reparto de los resultados, y «Lo que revisó» el empleado digital, con las últimas llamadas que terminó (la más reciente marcada en verde).
   - **Ampliado** (clic en el dashboard): además, la tarjeta del empleado digital (su estado, llamadas en curso, sugerencias y cuántas se aplicaron), el embudo marcadas → contestaron → aceptaron, quiénes piden que los llamen, el motivo principal del «no» y cuántas horas habría tomado a un agente humano.
   En la campaña de mañana se ve cuánto llevaba la de hoy en el mismo momento.
6. **Haz clic** en el botcito para que cuente cómo va la campaña, y en el dashboard para verlo en grande.
7. **Sugerencias.** Cuando el botcito detecta un patrón, se levanta, pasa por detrás del escritorio y recorre los tubos desde atrás (entre la fila y la pared del fondo, de frente a la sala) con cara de «analizando» (los ojos entrecerrados van de un lado a otro y aparece una lupa): se detiene en uno o dos tubos, se inclina a mirar las bolitas de cerca y termina frente al tubo de la evidencia, donde lo señala. El recorrido cambia cada vez (a veces se detiene por el camino, a veces llega hasta un tubo más allá y se devuelve), y vuelve al escritorio por el mismo pasillo de atrás: aparece un «!» sobre ese tubo y brillan las bolitas que lo prueban (por ejemplo, solo los «no» por el precio). Al mismo tiempo entra una sugerencia al panel de la derecha (en celular, con el botón «Sugerencias»). Cada una trae la hora, qué pasó con sus cifras («21 de las primeras 60 llamadas cayeron en el buzón (35 %)»), qué hacer, la regla que la activó y un botón para aplicarla en la próxima campaña. Se puede deshacer hasta lanzar la próxima campaña.
   El «!» y la tarjeta están enlazados: toca el «!» para ir a su sugerencia, o pasa el mouse por la tarjeta para ver brillar su evidencia en el muro. Al aplicarla, el «!» pasa a ✓.
   En pantalla, el panel y los textos las llaman **«Oportunidades de mejora»** (en el código siguen siendo `suggestions`).
   Las sugerencias no tienen hora fija: cada una tiene una regla (`detect` en `js/config.js`) que mira las cifras en vivo, solo cuenta llamadas ya resueltas y pide un mínimo de casos antes de opinar. Si llegan varias juntas, entran de a una. Si se aplica «Lanzar en la tarde», la campaña de mañana sale a las 2:00 p. m. y los buzones dejan de amontonarse al inicio.
   **La oficina recuerda tus decisiones.** Cada sugerencia que aplicas deja un objeto en la sala en ese momento, y sigue ahí en la próxima campaña: una nota «Próxima campaña: 2 p. m.» en el reloj de pared (que siempre marca la hora de la campaña), notas en la libreta del guion del escritorio (amarilla para el precio, rosa para la insistencia), una caja «Base nueva» en el mesón del café, el día marcado en el calendario y el router, que antes parpadeaba en ámbar y destellaba en rojo con cada llamada cortada, en verde fijo. Toca un objeto para ver su sugerencia.
8. Al terminar, cae la noche pero la luz del cuarto queda prendida, para revisar los tubos con calma. El botcito se sienta en la cama a disfrutar su tiempo libre y va diciendo frases («¡Ya terminé mi trabajo!», «Mañana es un día duro… ¿me apagas la luz?»). En la pared de la puerta hay un interruptor con un halo verde (y el botón «💡 Apagar la luz»): al tocarlo se apaga la luz y el botcito se acuesta a dormir. Si la vuelves a prender, se sienta otra vez. Antes de la campaña también sirve: prende la luz y el botcito despierta.
9. **Lanzar la próxima campaña con tus cambios.** Es la misma campaña, pero mejora solo en lo que aplicaste. El dashboard muestra una línea tenue con la campaña anterior. Si llegas a la meta, hay fiesta. Al final aparece el resumen «Antes vs. Ahora», que explica qué logró cada decisión.

**Retrato familiar.** En la pared de la puerta, junto al interruptor, cuelga un retrato del empleado digital con su gato Mishi y su pareja. El empleado digital sale con el color que elijas en «Personalizar». El marco es negro y el fondo de la foto, grafito. Tócalo y el botcito te habla de su familia.

**Mishi, el gato.** Cuando el botcito le sirve comida y lo acaricia, salen corazones de los dos. Durante la campaña, Mishi se siente atraído por las bolitas: se acerca al tubo donde acaba de caer una, se queda mirando hacia arriba moviendo la cola y de vez en cuando les tira un zarpazo. Tras unas cuantas visitas se le pasa la curiosidad y vuelve a dormir a su cojín. Si le sirven comida, va corriendo al plato.

**Muro de logros.** En la pared de la puerta, debajo del reloj y el calendario, cada campaña terminada cuelga un cuadro: «Campaña 1 · 16/24 aceptaciones», «Campaña 2 · 28/24 ⭐ ¡Meta cumplida!», con cuántos cambios se aplicaron. Quedan los tres últimos. Arriba, un neón verde con unos audífonos, una onda de voz y la palabra «Logros». Toca un cuadro y el botcito lo cuenta.

«Reiniciar demo» lo devuelve todo al principio y conserva el nombre, el color y el logo. «1x / 2x / 4x» cambia la velocidad.

## Datos de prueba

La operadora (Telenova), la campaña «Mejora tu plan», los clientes y las cifras son inventados.
Las cifras y los textos de las sugerencias viven en `js/config.js`. Cada campaña suma exactamente 400 llamadas.
Las cifras son inventadas, pero están en rangos habituales de una campaña saliente con voicebot a clientes actuales:
contesta cerca del 45 %, y acepta el 4 % de las llamadas marcadas (9 % de quienes contestan).

Si el cliente no aplica una sugerencia, esa cifra se queda igual que hoy. Los efectos son moderados: ninguna sugerencia
por sí sola llega a la meta de 24. Hay que combinar al menos tres (por ejemplo, «Ajustar el guion del precio»,
«Recontactar» y «Lanzar en la tarde»).

Las métricas son de operación (contestan, aceptan, pendientes de recontactar, motivos de rechazo y horas equivalentes de un agente humano). Salen de cifras inventadas (`today`, `motives`, `callMinutes`, `humanWrap` en `js/config.js`) y se marcan como «cifras de demostración» y «estimados».
Las horas humanas suponen que una persona hace las llamadas una tras otra, gasta 1,5 min por llamada en marcar y anotar, y pasa el 80 % de su jornada al teléfono: unas 21 h para las 400 llamadas que el empleado digital hace en 4 h.

Las conversaciones que se muestran en «Ver lo que leyó Claude» son de ejemplo y están pregeneradas:
la demo no usa ninguna clave ni conexión. En producción, Claude analizaría las conversaciones reales de cada campaña.

| | Campaña de hoy | Campaña de mañana (aplicando todo) |
|---|---|---|
| Contestadas | 180 (45 %) | 204 (51 %) |
| Buzón de voz | 100 | 76 |
| No contestó | 120 | 120 |
| No es titular | 24 | 12 |
| Llamadas cortadas | 8 | 3 |
| Volver a llamar | 25 | 32 |
| No interesado | 107 | 129 |
| Éxito (meta: 24) | 16 (4 %) | 28 (7 %) |

Qué aporta cada sugerencia, sola, a las aceptaciones: precio +4, recontactar +3, lanzar en la tarde +2,
actualizar la base +1, suavizar la insistencia +1 (sobre todo cambia molestias por «llámame después»), revisar la línea +1.

## Asesoría de Lía: guion con ramas

En las sugerencias de guion («Cuelgan justo después del precio» y «Algunos clientes se molestan cuando el bot insiste»)
aparece el botón **✦ Pedir asesoría a Lía**. El cliente escribe para qué empresa es la propuesta y elige el tono
(formal, de usted, o cercano, de tú). Lía se pone a analizar en la oficina y arma un guion de ventas con ramas:

- Un **árbol animado**: las ramas crecen desde el saludo, con un color por tipo de paso (verde: venta, ámbar: objeción,
  azul: volver a llamar o enviar información, gris: despedida). Al tocar un paso se ve su frase, la misma frase en el
  otro tono y a dónde lleva cada respuesta del cliente.
- **Descargar**: un `.docx` real, generado en el navegador sin internet ni librerías, con el encabezado
  «Horizonts · by ipcom». Incluye los principios (con los datos de la campaña que respaldan cada uno), el árbol como
  imagen, el guion paso a paso con tablas «si el cliente dice…», las objeciones, el vocabulario y los próximos pasos.

El contenido está en `js/guion.js` y salió del borrador revisado en `docs/guion-ventas-borrador.md`.
En producción, Claude armaría el guion con el objetivo y las conversaciones reales de la campaña.
Los modismos por país se definen aparte.

## Página de presentación

La página que explica el proyecto para el Claude CodeWeekend está en su propio repo,
[web-live-agent](https://github.com/karen-diaz-tro/web-live-agent), y se publica en
https://karen-diaz-tro.github.io/web-live-agent/. Usa copias de `js/config.js` y `js/botcito.js` para mostrar
a Lía en 3D: si cambian aquí, hay que copiarlos allá. Sus capturas se sacaron de esta demo con los ganchos
de `OD.api` (`openLights`, `openZoom`, `openCall`, `openGuion`, `toggleLight`).

## Video de la demo

Hay un video narrado (unos 9 minutos, voz en español latinoamericano y subtítulos) que recorre toda la demo:
personalizar, la campaña de hoy, los patrones que Lía señala, la tablet y una llamada, el dashboard, la vida de
la oficina (Mishi, el café, la pausa activa y la planta), la asesoría de guion con su Word, las mejoras aplicadas,
la campaña de mañana con la celebración de la meta y el resumen «Antes vs. Ahora».

El guion del video, con lo que se ve en pantalla y lo que dice la voz en cada momento, está en
`docs/guion-video-demo.md`. El video no se guarda en el repo por su tamaño: se grabó desde esta misma demo,
manejada con los ganchos de `OD.api`.

## Estructura

```
oficina-digital-karen/
├── index.html                     la página de la demo
├── favicon.svg                    ícono de la pestaña
├── README.md                      este archivo
├── css/
│   └── style.css                  estilos de los botones y paneles
├── js/
│   ├── config.js                  cifras, textos y colores (todo lo que se puede ajustar)
│   ├── sim.js                     simulador de las 400 llamadas
│   ├── botcito.js                 el botcito: cuerpo, caras, brazos, caminata
│   ├── office.js                  la oficina en 3D y la mini tablet de lucecitas
│   ├── funnel.js                  el muro de resultados: tubos, tablero de meta y bolitas
│   ├── decisions.js               los objetos que dejan en la sala las sugerencias aplicadas
│   ├── dashboard.js               el dashboard de la pared
│   ├── guion.js                   la asesoría de Lía: contenido del guion de ventas y dibujo del árbol
│   ├── docx.js                    la propuesta en Word (.docx armado en el navegador)
│   └── main.js                    la cámara, el guion del botcito, el panel de sugerencias y el resumen
├── docs/
│   ├── guion-ventas-borrador.md   borrador revisado del guion de ventas (base de js/guion.js)
│   └── guion-video-demo.md        guion del video narrado de la demo
├── lib/
│   ├── three.min.js               Three.js r128
│   └── THREE-LICENSE.txt          licencia MIT de Three.js
└── fonts/
    ├── poppins-latin-400-normal.woff2
    ├── poppins-latin-500-normal.woff2
    ├── poppins-latin-600-normal.woff2
    └── POPPINS-LICENSE.txt        licencia OFL de Poppins
```

Todo el 3D se dibuja desde cero con formas básicas. No hay modelos ni imágenes descargados.

Estilo Horizonts: negro y grafito, con el verde de la marca (`#2BE07A`) solo como acento, y la tipografía Poppins. Paredes grafito, luces blancas que bañan las paredes desde arriba, un letrero de neón verde con el nombre del empleado digital (cambia en «Personalizar»), el escritorio con borde verde y alfombras a cuadros en grises. Los avisos («!») son ámbar y lo aplicado (✓) es verde. Los neones brillan más de noche. Los brillos son texturas dibujadas en el momento, sin efectos de posproceso.

## Atajos de prueba

Se agregan a la dirección de `index.html` y sirven para revisar o grabar la demo sin esperar:

- `?auto=hoy` lanza la campaña de hoy sola. `&vel=2` o `&vel=4` la acelera.
- `?auto=manana` corre la de hoy, aplica todas las sugerencias y lanza la de mañana (`&aplicar=precio,horario` aplica solo esas).
- `&interruptor=1` toca el interruptor de la luz después de saltar (`=2` lo toca dos veces).
- `&saltar=40` adelanta 40 segundos de demo. `&dist=10` acerca la cámara (de 4 a 30), `&giro=1.2` la gira (de 0,08 a 1,5) y `&mover=300,0` la arrastra de lado esos pixeles.

Ejemplo: `index.html?auto=hoy&vel=2&saltar=36` deja la campaña de hoy a mitad de camino.

## Campañas grandes

La demo simula 400 llamadas, una luz por llamada. Con miles de llamadas, la tablet agruparía varias llamadas por luz (por ejemplo, 25 por luz con 10.000) y el color sería el resultado dominante del grupo.

## Detalle de una llamada

Con un clic en la tablet se abre el tablero ampliado, con las 400 lucecitas en grande y su leyenda de colores. Con un clic en cualquier lucecita se abre el detalle de esa llamada: una conversación de ejemplo (inventada), lo que concluyó Claude y la sugerencia que salió de ahí. Los guiones están en `callScripts` de `js/config.js`: cada resultado tiene entre 2 y 4 conversaciones de ejemplo que van rotando, así dos llamadas del mismo tipo no muestran la misma. Usan el nombre y la empresa que elija el cliente en «Personalizar».

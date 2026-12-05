# Guion con ramas · campaña «Mejora tu plan» (ventas)

Borrador del contenido que Lía usaría para armar el guion y la propuesta en Word.
Todavía no está en la app: primero se revisa este texto.

Datos de la demo que usa el guion (se reemplazan solos):

| Dato | Valor en la demo |
|---|---|
| `{bot}` | Lía (o el nombre que elijas en «Personalizar») |
| `{empresa}` | Telenova (o la empresa de «Personalizar») |
| `{nombre}` | nombre del cliente al que se llama |
| Plan actual → nuevo | 10 GB → 20 GB (el doble de gigas; los 10 GB son supuestos) |
| Precio | $9.900 más al mes (unos $330 al día) |
| Activación | queda listo hoy, sin cambiar número ni equipo |

---

## 1. Principios del guion

Salen de lo que Lía vio en la campaña:

1. **Primero el beneficio y después el precio.** En la campaña, el precio explica al menos el 30 % de los «no».
2. **Ofrecer una vez y ya.** Si el cliente dice «no» con firmeza, Lía se despide sin insistir. Quienes se molestaron fue por la insistencia.
3. **Abrir la puerta a «llámame después».** Muchos piden otro momento, y esos tienen interés.
4. **Frases cortas, de una idea cada una.** Es una llamada de voz: el cliente no puede releer.
5. **Lía siempre dice que es una asistente digital.** Es transparente y genera confianza.
6. **Confirmación explícita antes de activar.** El cliente dice «sí, acepto».

---

## 2. El árbol

Colores en la vista previa y en el Word: 🟢 camino a la venta · 🟠 objeción · 🔵 volver a llamar o enviar información · ⚪ despedida.

```
                                                 ┌─ «Sí» ─────────────── 🟢 C1 Confirmación ── 🟢 C3 Cierre ✓
                                                 │
                                                 ├─ «Es caro» ────────── 🟠 O1 Precio por día ──┬─ «Sí» → C1
                                                 │                                              └─ «No» → ⚪ D1
                       ┌─ «Sí, soy yo» ─ 🟢 N2 Beneficio ─ 🟢 N3 Oferta y precio
                       │                    │            ├─ «Ya tengo otro plan» ─ 🟠 O3 Comparar ─┬─ «Envíemela» → 🔵 C2
                       │                    │            │                                          └─ «No» → ⚪ D1
                       │                    │            ├─ «Lo pienso» ───────── 🔵 R1 Agendar
                       │                    │            └─ «No» (firme) ──────── ⚪ D1 Despedida amable
                       │                    │
                       │                    ├─ «Uso wifi, no lo necesito» ─ 🟠 O2 Para cuando sale ─┬─ «Bueno» → N3
                       │                    │                                                         └─ «No» → ⚪ D1
                       │                    ├─ «Lo paga mi empresa» ─ 🟠 O4 Info para consultar → 🔵 C2
                       │                    └─ «No me llame más» ─── ⚪ O5 Disculpa y no volver a llamar
 🟢 N1 Saludo ─────────┤
                       ├─ «No es él / ella» ─ 🔵 N1b ¿Cuándo lo encuentro? ─┬─ da una hora → 🔵 R1
                       │                                                       └─ «No sé» → ⚪ D1
                       ├─ «Número equivocado» ─ ⚪ D2 Gracias, actualizamos datos
                       └─ «Ahora no puedo» ─── 🔵 R1 Agendar
```

---

## 3. Cada paso, con sus dos tonos

**Formal** trata de usted. **Cercano** trata de tú. En Argentina el cercano usaría vos; eso se ajusta con los modismos del país.

### 🟢 N1 · Saludo
- **Formal:** «Buenos días, ¿hablo con {nombre}? Le habla {bot}, la asistente digital de {empresa}.»
- **Cercano:** «¡Hola! ¿Hablo con {nombre}? Soy {bot}, la asistente digital de {empresa}.»

| Si el cliente dice… | Va a… |
|---|---|
| «Sí, soy yo» / «¿De qué se trata?» | N2 Beneficio |
| «No es él / ella» | N1b |
| «Número equivocado» | D2 |
| «Ahora no puedo» | R1 Agendar |

### 🔵 N1b · No es el titular
- **Formal:** «Disculpe la molestia. ¿En qué momento podría encontrar a {nombre}?»
- **Cercano:** «¡Uy, disculpa! ¿Sabes a qué hora puedo encontrar a {nombre}?»

| Si dice… | Va a… |
|---|---|
| Da una hora | R1 (confirma esa hora) |
| «No sé» | D1 |

### 🟢 N2 · Beneficio (antes del precio)
- **Formal:** «Lo llamo porque, por ser cliente de {empresa}, puede tener el doble de gigas: pasar de 10 a 20 GB para navegar y usar sus redes sin preocuparse. ¿Le ha pasado quedarse sin datos antes de fin de mes?»
- **Cercano:** «Te llamo porque, por ser cliente de {empresa}, puedes tener el doble de gigas: pasar de 10 a 20 GB para navegar y usar tus redes tranquilo. ¿Te ha pasado quedarte sin datos antes de fin de mes?»

| Si dice… | Va a… |
|---|---|
| «Sí, me pasa» / «A veces» / «Cuénteme» | N3 Oferta |
| «Uso wifi, no lo necesito» | O2 |
| «Mi plan lo paga mi empresa» | O4 |
| «No me llame más» | O5 |

### 🟢 N3 · Oferta y precio
- **Formal:** «El cambio es de $9.900 más al mes, unos $330 al día, y queda listo hoy mismo, sin cambiar su número ni su equipo. ¿Se lo activo?»
- **Cercano:** «El cambio es de $9.900 más al mes, unos $330 al día, y queda listo hoy mismo, sin cambiar tu número ni tu celular. ¿Te lo activo?»

| Si dice… | Va a… |
|---|---|
| «Sí» | C1 Confirmación |
| «Es caro» | O1 |
| «Ya tengo otro plan» | O3 |
| «Lo pienso» / «Llámeme después» | R1 |
| «No» (firme) | D1 (sin insistir) |

### 🟠 O1 · «Es caro»
- **Formal:** «Lo entiendo. Son unos $330 al día y ya no tendría que comprar datos extra cuando se le acaban. ¿Lo activamos?»
- **Cercano:** «Te entiendo. Son unos $330 al día y ya no tendrías que comprar datos extra cuando se te acaban. ¿Lo activamos?»
- **Después:** «Sí» → C1 · «No» → D1. **Es la única vez que se reformula la oferta.**

### 🟠 O2 · «Uso wifi, no lo necesito»
- **Formal:** «Tiene razón, con wifi se ahorra datos. Los 20 GB le sirven para cuando está fuera: mapas, videollamadas o música en el camino. ¿Le gustaría tenerlos por si acaso?»
- **Cercano:** «Tienes razón, con wifi ahorras datos. Los 20 GB te sirven para cuando estás afuera: mapas, videollamadas o música en el camino. ¿Te gustaría tenerlos por si acaso?»
- **Después:** «Bueno» / «¿Cuánto cuesta?» → N3 · «No» → D1.

### 🟠 O3 · «Ya tengo otro plan»
- **Formal:** «Gracias por contarme. Si en algún momento quiere comparar, con {empresa} tendría 20 GB por $9.900 más sobre lo que paga hoy. ¿Le envío la información por mensaje?»
- **Cercano:** «¡Gracias por contarme! Si en algún momento quieres comparar, con {empresa} tendrías 20 GB por $9.900 más sobre lo que pagas hoy. ¿Te mando la información por mensaje?»
- **Después:** «Sí» → C2 · «No» → D1.

### 🟠 O4 · «Mi plan lo paga mi empresa»
- **Formal:** «Entiendo. ¿Le parece si le envío la información por mensaje para que la consulte en su empresa?»
- **Cercano:** «Entiendo. ¿Te mando la información por mensaje para que la consultes en tu trabajo?»
- **Después:** «Sí» → C2 · «No» → D1.

### ⚪ O5 · «No me llame más»
- **Formal:** «Disculpe la molestia. No lo volveremos a llamar por esta oferta. Que tenga un buen día.»
- **Cercano:** «Disculpa la molestia. No te volveremos a llamar por esta oferta. ¡Que tengas un buen día!»
- **Después:** fin. Se anota «no volver a llamar».

### 🔵 R1 · Agendar otro momento
- **Formal:** «Con gusto. ¿Le queda mejor en la mañana o en la tarde?» … «Perfecto, lo llamo el {día} a las {hora}. Gracias, {nombre}.»
- **Cercano:** «¡Claro! ¿Te queda mejor en la mañana o en la tarde?» … «Listo, te llamo el {día} a las {hora}. ¡Gracias, {nombre}!»
- **Después:** fin. Queda agendado para recontactar.

### 🟢 C1 · Confirmación
- **Formal:** «Excelente. Para confirmar: pasa al plan de 20 GB por $9.900 más al mes, desde hoy. ¿Me lo confirma diciendo «sí, acepto»?»
- **Cercano:** «¡Genial! Para confirmar: pasas al plan de 20 GB por $9.900 más al mes, desde hoy. ¿Me confirmas diciendo «sí, acepto»?»
- **Después:** «Sí, acepto» → C3 · tiene dudas → O1 (si es por el precio) o N3.

### 🔵 C2 · Enviar información
- **Formal:** «Listo, le llegará un mensaje con los detalles. Si decide cambiarse, responda «SÍ» y lo activamos.»
- **Cercano:** «¡Listo! Te llega un mensaje con los detalles. Si te animas, responde «SÍ» y lo activamos.»
- **Después:** fin.

### 🟢 C3 · Cierre ✓
- **Formal:** «Listo, {nombre}. Su plan de 20 GB ya está activo y le llegará un mensaje de confirmación. Gracias por seguir con {empresa}.»
- **Cercano:** «¡Listo, {nombre}! Tu plan de 20 GB ya está activo y te llega un mensaje de confirmación. ¡Gracias por seguir con {empresa}!»

### ⚪ D1 · Despedida amable
- **Formal:** «Entiendo, gracias por su tiempo. Si cambia de opinión, puede escribirnos cuando quiera. Que tenga un buen día.»
- **Cercano:** «Entiendo, ¡gracias por tu tiempo! Si cambias de opinión, escríbenos cuando quieras. ¡Que tengas un buen día!»

### ⚪ D2 · Número equivocado
- **Formal:** «Disculpe la molestia. Actualizaremos nuestros datos. Que tenga un buen día.»
- **Cercano:** «¡Uy, disculpa! Vamos a actualizar nuestros datos. ¡Que tengas un buen día!»

---

## 4. Tabla de objeciones (para el Word)

| Objeción | Qué responde Lía | Siguiente paso |
|---|---|---|
| «Es caro» | Lo pasa a costo por día ($330) y le recuerda que no tendría que comprar datos extra | Ofrece una vez más; si dice «no», se despide |
| «No lo necesito, uso wifi» | Le da la razón y le muestra para qué sirve fuera de casa | Si muestra interés, vuelve a la oferta |
| «Ya tengo otro plan» | Agradece y deja la comparación abierta | Envía la información por mensaje |
| «Lo paga mi empresa» | Ofrece información para que la consulte | Envía la información por mensaje |
| «Lo pienso» / «Llámeme después» | Agenda mañana o tarde | Queda para recontactar |
| «No me llame más» | Se disculpa y no insiste | Se anota «no volver a llamar» |

---

## 5. Vocabulario

**Conviene usar:** «por ser cliente», «el doble de gigas», «queda listo hoy», «sin cambiar su número», «unos $330 al día», «con gusto», «¿se lo activo?».

**Conviene evitar:**
- **«Solo $9.900»:** minimiza el precio y lo pone en primer plano. Las llamadas de la campaña que lo usaron terminaron en «no».
- **«Piénselo»** después de un «no»: se siente como insistencia.
- **«Oferta por tiempo limitado»** y **«última oportunidad»:** presionan.
- **Tecnicismos** como «megas», «tasa de transferencia» o «portabilidad».
- **«¿Está seguro?»:** suena a que duda del cliente.

---

## 6. Modismos por país

**Pendiente.** Lo definimos cuando decidas los países. La idea es una lista corta por país, formal y cercana, con saludos, despedidas, cómo decir «celular» o «datos», y si se usa tú, usted o vos.

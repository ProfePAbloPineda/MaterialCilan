# Solucionario Privado Docente · Apunte Teórico Unidad 1 (Automatización Industrial)

> **ARCHIVO DE USO EXCLUSIVO DOCENTE.** No distribuir junto al cuadernillo impreso del estudiante.
> **Colegio Industrial Las Nieves (CILAN)** · Especialidad de Electrónica · Módulo Nº 9 (OA 7 · AE 0 y AE 1 · 4° Año · 2027)

---

## Capítulo 1 — Concepto de Automatización
- **E1.1:** **Mecanización** reemplaza el esfuerzo físico humano mediante una máquina, pero el operador sigue controlando cuándo encender, detener o ajustar el proceso (ej.: torno manual, taladro de pedestal). **Automatización** incorpora sensores, controladores y actuadores para que el sistema tome decisiones y corrija su funcionamiento sin intervención manual continua (ej.: torno CNC, banda clasificadora con sensores y PLC).
- **E1.2:** Cualquier par válido con variable física y beneficio claro. Ejemplos: cotidiano = refrigerador/termo eléctrico (temperatura; ahorro de energía y conservación); industrial = llenadora automática de botellas o control de presión en caldera (nivel/volumen o presión; repetibilidad, calidad y seguridad).

## Capítulo 2 — Lazo Abierto vs Lazo Cerrado
- **E2.1:**
  - a) Microondas 2 min: **Lazo Abierto (LA)** — funciona solo por tiempo fijo, no mide si la comida está tibia o hirviendo.
  - b) Refrigerador a 4 °C: **Lazo Cerrado (LC)** — posee sensor/termostato que mide la temperatura interior y enciende/apaga el compresor.
  - c) Ventilador en velocidad 2: **Lazo Abierto (LA)** — gira a una velocidad fija sin medir la temperatura de la habitación.
  - d) Estanque con sensor ultrasónico: **Lazo Cerrado (LC)** — mide continuamente el nivel real (PV) para regular la bomba.
- **E2.2:** Al bajar la temperatura externa aumentan las pérdidas de calor; como la potencia sigue fija al 60% y no hay sensor, la temperatura interna del horno cae por debajo de lo requerido. **Solución:** instalar un sensor de temperatura (PT100/termocupla) conectado a un controlador (PLC/PID) que mida la temperatura real y aumente la potencia del calefactor automáticamente (lazo cerrado).
- **E2.3:** Es preferible **lazo abierto** cuando: 1) la variable es muy costosa o difícil de medir en línea; 2) las perturbaciones son mínimas y el proceso es altamente predecible; 3) se busca menor costo, simplicidad y ausencia total de riesgo de oscilación por realimentación.

## Capítulo 3 — Elementos del Lazo Cerrado
- **E3.1:**
  - **Setpoint (SP):** `50 L/min`.
  - **Sensor:** Caudalímetro de turbina (`4–20 mA`).
  - **Controlador / Comparador:** PLC Delta (resta lógica `e = SP − PV` y bloque de control).
  - **Actuador:** Variador de Frecuencia (VDF).
  - **Carga / Planta:** Motobomba y tubería de riego agrícola.
  - **Perturbación posible:** Apertura/cierre de ramales de riego, variación de presión en la fuente de agua o obstrucción parcial de filtros.
- **E3.2:**
  - Con `SP = 80 °C` y `PV = 68 °C`: `e = 80 − 68 =` **`+12 °C`** (error positivo → falta calor → el controlador debe **aumentar** la potencia de calefacción).
  - Con `PV = 86 °C`: `e = 80 − 86 =` **`−6 °C`** (error negativo → sobra calor → el controlador debe **reducir o cortar** la calefacción).

## Capítulo 4 — Sensores de 3 Hilos PNP y NPN
- **E4.1:** Es un sensor **PNP** (*sourcing*), porque al detectar entrega **`+24 V`** (`+23,8 V`) en el hilo negro respecto a `0 V`. El borne común `S/S` del PLC debe conectarse a **`0 V (GND)`**.
- **E4.2:** Como el sensor **NPN** conmuta el hilo negro a `0 V`, la bobina del relé debe conectarse entre **`+24 V` (cable café / riel positivo)** en un terminal (`A1`) y el **hilo negro (salida del sensor)** en el otro terminal (`A2`). *(Recomendable añadir diodo de rueda libre en antiparalelo sobre la bobina DC).*
- **E4.3:** Porque un sensor PNP requiere `S/S = 0 V` y un sensor NPN requiere `S/S = +24 V`: con un solo borne común `S/S`, uno de los dos sensores jamás generará diferencia de potencial a través de la entrada del PLC. **Soluciones válidas:** 1) usar todos los sensores del mismo tipo (idealmente PNP); 2) intercalar un **relé interfaz** (o módulo optoacoplador inversor) en el sensor que no coincide para entregar una señal de contacto seco compatible con `S/S`; o 3) usar un PLC/tarjeta con grupos de entradas con comunes `S/S` independientes.

## Capítulo 5 — Actuadores, VDF, Cargas y PLC
- **E5.1:**
  - a) Como `0–10 V` corresponde linealmente a `0–50 Hz` (`0–100%`), el `70%` (`35 Hz`) requiere `0,70 × 10 V =` **`7,0 V`**.
  - b) Ventajas del VDF frente a contactor ON-OFF: regulación fina y continua del caudal sin oscilaciones ni golpes de ariete, arranque/parada suaves (menor corriente de partida y menor desgaste mecánico), ahorro de energía eléctrica y protección integrada del motor.
- **E5.2:** El **ciclo de barrido (Scan)** es el bucle continuo (en milisegundos) que ejecuta la CPU del PLC: **1) Leer estado de todas las entradas** → **2) Ejecutar el programa lógico/PID** → **3) Actualizar todas las salidas** (y repetir). Ejemplos válidos: Entrada digital = pulsador/sensor PNP; Entrada analógica = transmisor de nivel `0–10 V` o `4–20 mA`; Salida digital = contactor/electroválvula ON-OFF; Salida analógica = consigna `0–10 V` hacia un VDF o válvula proporcional.
- **E5.3:**
  - a) **Actuador ON-OFF** (electroválvula neumática 5/2 o 3/2 accionada por salida digital 24 V del PLC): solo requiere dos posiciones (extender para expulsar y retraer), rápida y económica.
  - b) **Actuador lineal/proporcional** (**Variador de Frecuencia VDF** comandado por `0–10 V` o `4–20 mA`): permite variar continuamente la velocidad del ventilador entre 0% y 100%, ahorrando energía y manteniendo la presión del ducto sin saltos bruscos.

## Capítulo 6 — Técnicas de Control (ON-OFF, P, PI, PID)
- **E6.1:** La **banda de histéresis** (`21 °C` a `23 °C`) crea una zona muerta que evita encendidos y apagados continuos alrededor del Setpoint. Con histéresis de `0 °C`, cualquier mínima variación o ruido haría conmutar el contactor cientos de veces por minuto (*chattering*), quemando sus contactos y dañando el compresor o la carga.
- **E6.2:**
  - a) Se llama **error en estado estacionario** o ***offset***.
  - b) Se agrega la **acción Integral (I)** (formando un controlador **PI**), que acumula el error en el tiempo hasta anularlo (`offset = 0`). La acción Derivativa (D) se evita ante ruido por oleaje porque calcula la derivada (velocidad de cambio) del error y **amplifica los picos de ruido**, haciendo vibrar violentamente la válvula o el VDF.
- **E6.3:** Verificar que el bosquejo incluya ejes rotulados (`PV` en vertical, `t` en horizontal), línea punteada horizontal `SP`, curva **P** estabilizándose visiblemente por debajo de `SP` (con flecha indicando *offset*), y curva **PID** subiendo rápido, con mínimo sobrepaso y estabilizándose exactamente sobre `SP` (`error = 0`).

## Capítulo 7 — Integración y Estanque (Factory I/O)
- **E7.1:**
  - a) Al abrir la descarga, sale más agua de la que entra, por lo que el nivel `PV` **desciende** bajo el 60% y el error `e = SP − PV` se vuelve **positivo** (pidiendo mayor caudal de entrada).
  - b) Con control **solo Proporcional (P)**, el controlador abrirá más la válvula/VDF pero **no volverá exactamente al 60%**: quedará estabilizado por debajo del Setpoint (con *offset* estacionario necesario para mantener abierta la válvula contra la descarga). Con control **PI**, la acción integral seguirá aumentando la apertura hasta igualar el caudal de salida y devolver el nivel **exactamente al 60%** (`error = 0`).
- **E7.2:** Verificar coherencia técnica completa:
  - 1) Sensor: PT100 / termocupla / transmisor `4–20 mA` o `0–10 V` (o LM35/DHT22 en escala pequeña).
  - 2) Controlador y técnica: PLC o controlador dedicado con **PID** (o **PI**), justificando que se exige `30,0 °C` exactos (sin *offset* y compensando inercia térmica).
  - 3) Actuador: SSR / relé de estado sólido con modulación proporcional (PWM / ángulo de fase) o válvula proporcional de vapor/agua caliente.
  - 4) Carga / Planta: resistencia calefactora + cámara de fermentación.
  - 5) Perturbación: apertura de puerta, carga de masa fría o cambio de temperatura ambiental.
  - 6) Diagrama de bloques cerrado con los 5 elementos, flecha de realimentación desde Sensor al Comparador (`+`/`−`), `SP = 30,0 °C`, `PV` y Perturbación entrando a la Planta.

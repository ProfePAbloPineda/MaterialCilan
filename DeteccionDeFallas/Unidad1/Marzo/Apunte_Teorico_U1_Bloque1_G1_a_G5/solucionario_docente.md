# Solucionario Privado Docente · Apunte Teórico Bloque 1 (`G-M6-01` a `G-M6-05`)

> **ARCHIVO DE USO EXCLUSIVO DOCENTE.** No distribuir a los estudiantes junto con el cuadernillo impreso.
> **Colegio Industrial Las Nieves (CILAN)** · Especialidad de Electrónica · Módulo Nº 6 (4° Año · 2027)

---

## Capítulo 1 (`G-M6-01`)

- **E1.1:**
  - Puentear el borne negativo `(−)` de CH1 con el borne positivo `(+)` de CH2: ese punto común es **`0 V (GND)`**.
  - En el borne positivo `(+)` libre de CH1 se miden **`+12 V`** respecto a GND.
  - En el borne negativo `(−)` libre de CH2 se miden **`−12 V`** respecto a GND.
  - Entre el borne `+12 V` y el borne `−12 V` el multímetro marcará **`24,0 V`** (`+12 − (−12) = 24 V`).

- **E1.2:**
  - `5%` de `22 kΩ` = `0,05 × 22 = 1,10 kΩ`.
  - **Rango permitido:** desde **`20,90 kΩ`** hasta **`23,10 kΩ`**.
  - **Error %:** `(|20,1 − 22,0| / 22,0) × 100 = (1,9 / 22,0) × 100 =` **`8,64%`**.
  - **Estado:** **Fuera de especificación / tolerancia** (menor al mínimo de `20,90 kΩ`; reemplazar o considerar valor real en el cálculo ajustado).

- **E1.3:**
  - `Error (%) = (|8,21 − 8,55| / 8,55) × 100 = (0,34 / 8,55) × 100 =` **`3,98%`**.
  - **Interpretación:** dentro del rango normal (`0%–5%`), atribuible a tolerancias de resistencias (`±5%`), ajuste de fuente y offset.

---

## Capítulo 3 (`G-M6-02` · Amplificador No Inversor DC)

- **E3.1:**
  - a) `Av = 1 + (33 kΩ / 10 kΩ) = 1 + 3,3 =` **`+4,3`**.
  - b) Para `Vin = 0,80 V`: `Vout = 4,3 × 0,80 =` **`+3,44 V`**. Para `Vin = 2,00 V`: `Vout = 4,3 × 2,00 =` **`+8,60 V`** (ambos en región lineal).
  - c) Para `Vin = 3,00 V`: el valor ideal sería `4,3 × 3,00 = 12,90 V`, pero supera la fuente `+12 V`. En un LM358 se medirá **`≈ +10,5 V` (saturación positiva)** porque el integrado no es rail-to-rail positivo y pierde ~1,5 V internos.

- **E3.2:**
  - `Av = 1 + (RF / R1) ⇒ 6,6 = 1 + (RF / 10 kΩ) ⇒ RF / 10 kΩ = 5,6 ⇒` **`RF = 56 kΩ`** (valor comercial estándar exacto!).
  - **Vin máximo lineal:** `Vin_max = 10,5 V / 6,6 =` **`1,59 V`**.

- **E3.3 (Diagnóstico):**
  - **Región:** **lineal** (`V+ = V− = +1,00 V` y salida lejos de saturación).
  - **Ganancia observada:** `Av = +1,00 V / +1,00 V = +1` (se comportó como **seguidor de tensión / buffer**).
  - **Causa raíz:** **`R1` (10 kΩ a GND) está abierta o desconectada de GND** (o bien `RF` está en cortocircuito directo entre Pin 1 y Pin 2). Si `R1` queda abierta, no circula corriente por `RF`, toda la salida regresa a Pin 2 y `Vout = Vin = +1,00 V`.
  - **Corrección:** desenergizar, verificar continuidad de `R1` hacia `0 V (GND)` y resistencia `RF ≈ 47 kΩ` entre Pin 1 y Pin 2; reconectar `R1` a GND y comprobar `Vout ≈ +5,70 V`.

---

## Capítulo 4 (`G-M6-03` · Amplificador Inversor DC)

- **E4.1:**
  - a) `Av = −(68 kΩ / 22 kΩ) =` **`−3,09`**.
  - b) Para `Vin = +2,00 V`: `Vout = −3,09 × 2,00 =` **`−6,18 V`**; corriente `I = 2,00 V / 22 kΩ =` **`0,091 mA` (`90,9 µA`)**.
  - c) Para `Vin = −1,50 V`: `Vout = −3,09 × (−1,50) =` **`+4,64 V`** (salida positiva, porque invierte el signo negativo de la entrada!).

- **E4.2:**
  - Ganancia requerida: `Av = −2,50 V / +10,0 V = −0,25`.
  - `|Av| = RF / R1 ⇒ 0,25 = RF / 20 kΩ ⇒` **`RF = 5 kΩ`** (en taller comercial: `4,7 kΩ` o dos de `10 kΩ` en paralelo = `5,0 kΩ`).
  - **Por qué no sirve un no inversor:** la ganancia del no inversor es `Av = 1 + RF/R1 ≥ +1`; nunca puede entregar una ganancia menor a 1 (atenuar) ni invertir el signo.

- **E4.3 (Diagnóstico):**
  - **Causa raíz:** **`RF` (47 kΩ) está abierta / desconectada** entre Pin 1 y Pin 2.
  - **Explicación:** sin `RF` el circuito queda en lazo abierto. Como no entra corriente al Pin 2, no hay caída en `R1` y todo `Vin = +1,00 V` aparece directamente en Pin 2 (`V− = +1,00 V > V+ = 0,00 V`), llevando la salida inmediatamente a saturación negativa (`≈ −11,6 V`).
  - **Confirmación sin energía:** apagar la fuente (OFF) y medir con óhmetro entre Pin 1 y Pin 2 (marcará `OL` / circuito abierto en vez de ~`47 kΩ`).

---

## Capítulo 5 (`G-M6-04` · Comparador de Voltaje)

- **E5.1:**
  - `Vumbral = Vcc · R2 / (R1 + R2) ⇒ 4,00 = 12,0 × 10 kΩ / (R1 + 10 kΩ)`.
  - `R1 + 10 = 120 / 4 = 30 kΩ ⇒` **`R1 = 20 kΩ`** (comercial cercano: dos de `10 kΩ` en serie o `22 kΩ`).
  - **% de recorrido de RV1:** `(4,00 / 12,0) × 100 =` **`33,33%`**.

- **E5.2:**
  - `I_LED = (10,5 V − 2,0 V) / 470 Ω = 8,5 V / 470 Ω = 0,01809 A =` **`18,1 mA`**.
  - **¿Es segura?** **Sí**, está por debajo de los `20 mA` máximos recomendados (aunque cerca del límite; en taller `1 kΩ` da mayor margen térmico).

- **E5.3 (Comparador inversor: Pin 3 `+` = 6,00 V fijo, Pin 2 `−` = sensor):**
  - a) Sensor en **`8,50 V`**: `V− (8,50 V) > V+ (6,00 V)` ⇒ **`Vout ≈ 0,0 V` (estado BAJO), LED APAGADO**.
  - b) Sensor en **`4,20 V`**: `V− (4,20 V) < V+ (6,00 V)` ⇒ **`Vout ≈ +10,5 V` (estado ALTO), LED ENCENDIDO** (alerta de batería baja).

---

## Capítulo 6 (`G-M6-05` · Amplificador Restador / Diferencial)

- **E6.1:**
  - a) `Vout = 4,50 − 1,20 =` **`+3,30 V`**.
  - b) `Vout = 1,20 − 4,50 =` **`−3,30 V`**.
  - c) `Vout = 3,40 − 3,40 =` **`0,00 V`** (rechazo en modo común).

- **E6.2:**
  - Para balance y ganancia `k = 4`: `R2 / R1 = R4 / R3 = 4`. Con `R1 = R3 = 10 kΩ` ⇒ **`R2 = 40 kΩ`** y **`R4 = 40 kΩ`** (en práctica: `39 kΩ` emparejadas).
  - `Vout = 4 × (2,65 V − 2,15 V) = 4 × 0,50 V =` **`+2,00 V`**.

- **E6.3 (Diagnóstico):**
  - Corriente por `R3` (`10 kΩ`): `I = (4,00 − 2,00) / 10 kΩ =` **`0,20 mA`**.
  - Caída en `R4`: `2,00 − 0,20 = 1,80 V`.
  - Valor estimado de `R4`: `R4 = 1,80 V / 0,20 mA =` **`9,0 kΩ`** (o `9,1 kΩ` / resistencia de `10 kΩ` fuera de tolerancia hacia abajo).

---

## Capítulo 7 (Ejercicios Integradores Finales)

- **E7.1:**
  - a) **Amplificador No Inversor DC** con fuente simple **`+12 V / 0 V`** (conserva polaridad positiva; con `Av = +5`, `Vout` llega hasta `+5 V`, dentro de la región lineal).
  - b) **Comparador de Voltaje** (no inversor) en lazo abierto con fuente simple **`+12 V / 0 V`** y umbral `V− = 7,5 V` en Pin 2.
  - c) **Amplificador Inversor DC** con fuente simétrica **`±12 V`** (`Av = −0,25`, `RF < R1`: permite atenuar e invertir signo simultáneamente).
  - d) **Amplificador Restador / Diferencial** balanceado (`R2/R1 = R4/R3`) con fuente simétrica **`±12 V`** (mide diferencia entre dos puntos flotantes rechazando ruido en modo común).

- **E7.2:**
  - a) **Región lineal** (Pin 8 = `+12 V`, Pin 4 = `−12 V`, y se cumple tierra virtual `Pin 2 = Pin 3 = 0,00 V`; salida `−2,20 V` lejos de saturación).
  - b) **Error %:** `(|−2,20 − (−4,70)| / |−4,70|) × 100 = (2,50 / 4,70) × 100 =` **`53,19%`** (error grave > 10%).
  - c) **Ganancia real:** `Av = −2,20 V / +1,00 V =` **`−2,2`**. Como `R1 = 10 kΩ`, `RF = 2,2 × 10 kΩ =` **`22 kΩ`** (se instaló una resistencia comercial de `22 kΩ` — rojo-rojo-naranja — en lugar de `47 kΩ` — amarillo-violeta-naranja).

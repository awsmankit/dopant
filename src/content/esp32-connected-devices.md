---
title: "Connected devices: Wi-Fi and Bluetooth with the ESP32"
summary: What the ESP32's built-in radio adds, and how to put a reading on a web page, an MQTT topic or a phone over Bluetooth, run for months on a battery, and keep passwords out of your code.
level: intermediate
minutes: 25
format: lessons
prerequisites: [microcontrollers-arduino, serial-buses-uart-i2c-spi, power-for-projects]
needs:
  - setup(), loop(), millis() and uploading a sketch | microcontrollers-arduino
  - milliamps, microamps and powers of ten | numbers-for-electronics
  - a regulator turning battery voltage into 3.3 V | power-supplies-regulators
  - battery capacity in milliamp-hours | power-for-projects
  - bytes, and the low byte and high byte of a number | programming-from-zero
reviewed: 2026-11-30
sources:
  - ESP32 Series Datasheet v5.3 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
  - ESP32-S2 Series Datasheet v1.9 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-s2_datasheet_en.pdf
  - ESP32-S3 Series Datasheet v2.2 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-s3_datasheet_en.pdf
  - ESP32-C3 Series Datasheet v2.5 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-c3_datasheet_en.pdf
  - ESP32-C6 Series Datasheet v1.6 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-c6_datasheet_en.pdf
  - ESP32-C5 Series Datasheet v1.5 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-c5_datasheet_en.pdf
  - ESP32-H2 Series Datasheet v1.3 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-h2_datasheet_en.pdf
  - Arduino ESP32 core, installing (Espressif) | https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html
  - Arduino ESP32 core, Wi-Fi API (Espressif) | https://docs.espressif.com/projects/arduino-esp32/en/latest/api/wifi.html
  - Arduino ESP32 core 4.0.0, WebServer HelloServer example | https://raw.githubusercontent.com/espressif/arduino-esp32/4.0.0/libraries/WebServer/examples/HelloServer/HelloServer.ino
  - Arduino ESP32 core 4.0.0, BLE API documentation | https://raw.githubusercontent.com/espressif/arduino-esp32/4.0.0/docs/en/api/ble.rst
  - Arduino ESP32 core 4.0.0, BLE migration guide from 3.x | https://raw.githubusercontent.com/espressif/arduino-esp32/4.0.0/libraries/BLE/MIGRATION.md
  - Arduino ESP32 core 4.0.0, deep sleep TimerWakeUp example | https://raw.githubusercontent.com/espressif/arduino-esp32/4.0.0/libraries/ESP32/examples/DeepSleep/TimerWakeUp/TimerWakeUp.ino
  - Arduino ESP32 core 4.0.0, NetworkClientSecure (WiFiClientSecure) header | https://raw.githubusercontent.com/espressif/arduino-esp32/4.0.0/libraries/NetworkClientSecure/src/NetworkClientSecure.h
  - ESP-IDF, sleep modes for ESP32 (Espressif) | https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/system/sleep_modes.html
  - MicroPython quick reference for the ESP32 | https://docs.micropython.org/en/latest/esp32/quickref.html
  - MQTT Version 3.1.1 (OASIS Standard) | https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html
  - ArduinoMqttClient library (Arduino) | https://github.com/arduino-libraries/ArduinoMqttClient
  - ArduinoMqttClient WiFiSimpleSender example | https://raw.githubusercontent.com/arduino-libraries/ArduinoMqttClient/master/examples/WiFiSimpleSender/WiFiSimpleSender.ino
  - PubSubClient README (maintenance notice) | https://raw.githubusercontent.com/knolleary/pubsubclient/master/README.md
  - mosquitto.conf manual (Eclipse Mosquitto) | https://mosquitto.org/man/mosquitto-conf-5.html
  - test.mosquitto.org, public test broker | https://test.mosquitto.org/
  - Bluetooth Core Specification 5.4, Generic Attribute Profile (GATT) | https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-54/out/en/host/generic-attribute-profile--gatt-.html
  - Bluetooth Core Specification 5.4, Link Layer | https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-54/out/en/low-energy-controller/link-layer-specification.html
  - Bluetooth SIG assigned numbers, service UUIDs | https://bitbucket.org/bluetooth-SIG/public/raw/main/assigned_numbers/uuids/service_uuids.yaml
  - Bluetooth SIG assigned numbers, characteristic UUIDs | https://bitbucket.org/bluetooth-SIG/public/raw/main/assigned_numbers/uuids/characteristic_uuids.yaml
  - Bluetooth SIG GATT Specification Supplement, Temperature characteristic | https://bitbucket.org/bluetooth-SIG/public/raw/main/gss/org.bluetooth.characteristic.temperature.yaml
  - Removing sensitive data from a repository (GitHub Docs) | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
  - ESP32 Wi-Fi networking in the simulator (Wokwi docs) | https://docs.wokwi.com/guides/esp32-wifi
  - ESP32-DevKitC user guide (Espressif) | https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/index.html
---

## Why this matters

An Arduino Uno can read a sensor, but it cannot tell your phone. The **ESP32** is a microcontroller with a radio on the same chip, so the sketches you already write can send readings over Wi-Fi or Bluetooth. That turns a gadget on your desk into a sensor you can read from anywhere.

## What you will be able to do

- Pick an ESP32 chip that has the radio you need.
- Put a reading on a web page, an MQTT topic or a phone app.
- Make a battery sensor last months by sleeping between readings.

## A microcontroller with a radio

The original ESP32 has two processor cores (one on a few versions) at up to 240 MHz, 520 KB of SRAM and a 2.4 GHz radio for Wi-Fi, Bluetooth Classic and **Bluetooth Low Energy (BLE)**. Newer chips in the family drop or add radios. You program all of them from the Arduino IDE.

```figure
id: esp32-radio-family
kind: interactive
what: A row of seven chip tiles (ESP32, ESP32-S2, ESP32-S3, ESP32-C3, ESP32-C6, ESP32-C5, ESP32-H2) above a drawing of the selected chip as a block diagram, with a processor block, an SRAM block and five radio blocks (Wi-Fi 2.4 GHz, Wi-Fi 5 GHz, Bluetooth Classic, Bluetooth LE, 802.15.4 for Thread and Zigbee). Radios the chip has are lit and labelled with their standard; missing ones are greyed and struck through. Clicking a radio block instead highlights every chip that has it.
teaches: The ESP32 family shares one programming model but not one radio set: only the original has Bluetooth Classic, the S2 has no Bluetooth, the H2 has no Wi-Fi, and only the C5 joins 5 GHz Wi-Fi.
```

<details class="more"><summary>More detail: setting up the IDE, MicroPython, and 3.3 V power</summary>

**Arduino IDE.** In File › Preferences, add `https://espressif.github.io/arduino-esp32/package_esp32_index.json` to the additional boards manager URLs, open Tools › Board › Boards Manager, install the **esp32** platform by Espressif, then pick your board (for a plain ESP32 board, "ESP32 Dev Module"). This is the **ESP32 Arduino core**; version 4.0.0 came out in November 2026. `digitalWrite`, `millis` and `Serial` work as on the Uno; Wi-Fi and Bluetooth come as extra libraries.

**MicroPython.** You can instead flash MicroPython onto the chip and type Python. Joining Wi-Fi is `wlan = network.WLAN()`, `wlan.active(True)`, `wlan.connect('ssid', 'key')`.

**It is a 3.3 V chip.** The ESP32 datasheet gives a supply of 3.0 V to 3.6 V (3.3 V typical) for chips with flash in the package, and an input-high limit of the supply plus 0.3 V, so a 5 V signal from an Uno is out of range. The supply must be able to deliver at least 0.5 A, because the radio draws bursts of up to 240 mA when it transmits.

| Chip | Processor | Radios (from each datasheet) |
|---|---|---|
| ESP32 | 2 (or 1) × Xtensa LX6, 240 MHz | Wi-Fi 802.11 b/g/n, Bluetooth 4.2 Classic and LE |
| ESP32-S2 | 1 × Xtensa LX7, 240 MHz | Wi-Fi 802.11 b/g/n only |
| ESP32-S3 | 2 × Xtensa LX7, 240 MHz | Wi-Fi 802.11 b/g/n, Bluetooth 5 (LE) |
| ESP32-C3 | 1 × RISC-V, 160 MHz | Wi-Fi 802.11 b/g/n, Bluetooth 5 (LE) |
| ESP32-C6 | 1 × RISC-V, 160 MHz | Wi-Fi 6 at 2.4 GHz, Bluetooth 5 (LE), 802.15.4 |
| ESP32-C5 | 1 × RISC-V, 240 MHz | Wi-Fi 6 at 2.4 and 5 GHz, Bluetooth 5 (LE), 802.15.4 |
| ESP32-H2 | 1 × RISC-V, 96 MHz | Bluetooth 5 (LE), 802.15.4; no Wi-Fi |

</details>

## Join Wi-Fi and serve a page

As a **station** the ESP32 joins your Wi-Fi router the way a phone does, and the router gives it an **IP address**: its number on your network. A browser on the same network can then open that address and get the page your sketch sends. Click through it.

```figure
id: esp32-wifi-join-serve
kind: animation
what: Three devices in a row, an ESP32 board, a Wi-Fi router and a laptop with a browser, and below them a five-line code strip. Five steps, each drawn as a labelled message travelling between two devices with the matching line of code highlighted - join the network by name and password, password accepted, the router hands out the address 192.168.1.42, the browser sends GET http://192.168.1.42/, the ESP32 answers 200 OK with "Temperature: 21.5 C", which appears in the browser window. Clicking the glowing device whose turn it is (or Next) moves to the next step.
teaches: Joining Wi-Fi gives the ESP32 an address on your network, and serving a page is just answering a browser's request at that address; each step is one line of the sketch.
```

```cpp
#include <WiFi.h>
#include <WebServer.h>
#include "secrets.h"            // defines WIFI_SSID and WIFI_PASS (see the last lesson)

WebServer server(80);           // port 80: the usual port for web pages

void handleRoot() {
  float t = 21.5;               // put your sensor reading here
  server.send(200, "text/plain", "Temperature: " + String(t) + " C");
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);          // station: join an existing network
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  Serial.println(WiFi.localIP());   // type this address into a browser
  server.on("/", handleRoot);
  server.begin();
}

void loop() {
  server.handleClient();        // answer any browser that is asking
}
```

<details class="more"><summary>More detail: what each step is called, 2.4 GHz only, and sending instead of serving</summary>

- **SSID** is the network's name. The password check is WPA2 or WPA3 security, which encrypts the radio link between the ESP32 and the router.
- The router's **DHCP** server (dynamic host configuration protocol) hands out the IP address. Addresses such as 192.168.x.x are local: only devices on your own network can reach them, which is why a friend across town cannot open your page.
- **HTTP** (hypertext transfer protocol) is the request-and-answer language of the web. `GET /` asks for the main page; status 200 means OK.
- The original ESP32 does Wi-Fi only at 2.4 GHz (802.11 b/g/n), so it never sees a 5 GHz-only network.
- To **send** a reading to a server instead, use the core's `HTTPClient`: `http.begin(url)`, then `http.GET()` or `http.POST(body)`. Your server then has to be running somewhere, which is why the next lesson uses a broker.
- The ESP32 can also be an **access point** (`WiFi.softAP`), making its own network for a phone to join, which is handy when there is no router.

</details>

## MQTT: publish once, reach every subscriber

**MQTT** is a small messaging protocol (a set of rules for messages). Every device connects to one server, the **broker**. A sensor **publishes** a reading to a **topic** such as home/kitchen/temp, and the broker passes it to every client that **subscribed** to a matching topic. Click a sensor.

```figure
id: mqtt-publish-subscribe
kind: interactive
what: Three publishers on the left (kitchen sensor on home/kitchen/temp, garage sensor on home/garage/temp, door switch on home/door), each an ESP32 linked through a Wi-Fi router to a broker in the middle, and three subscribers on the right (phone app subscribed to home/#, kitchen display to home/kitchen/temp, temperature log to home/+/temp). Clicking a publisher sends a message dot to the broker, which forwards copies only to the subscribers whose filter matches; they light up and show the payload, and a panel explains why each one did or did not get it. A key explains + (any one level) and # (everything below).
teaches: Publishers never address subscribers; the broker matches topics against each subscription, so one publish reaches every interested client and nobody else.
```

```cpp
#include <WiFi.h>
#include <ArduinoMqttClient.h>
#include "secrets.h"

WiFiClient net;
MqttClient mqtt(net);

void setup() {
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  mqtt.setId("kitchen-sensor");
  mqtt.setUsernamePassword(MQTT_USER, MQTT_PASS);
  while (!mqtt.connect("192.168.1.10", 1883)) delay(2000);  // your broker's address
}

void loop() {
  mqtt.poll();                       // keeps the connection alive
  mqtt.beginMessage("home/kitchen/temp");
  mqtt.print(21.5);                  // your reading
  mqtt.endMessage();
  delay(10000);
}
```

<details class="more"><summary>More detail: why MQTT suits small devices, wildcards, brokers and libraries</summary>

**Why it suits small devices.** The MQTT standard calls it light weight and simple to implement, for places "where a small code footprint is required and/or network bandwidth is at a premium". The device makes one outgoing connection to the broker, so it needs no fixed address and no open port, and it never needs to know who is listening.

**Topics and wildcards.** Levels are separated by `/`. In a subscription, `+` matches exactly one level (`home/+/temp` matches `home/garage/temp`) and `#`, which must come last, matches that level and everything below it (`home/#` also matches `home` itself). Publishers always use full topic names, never wildcards.

**Ports.** 1883 is registered for MQTT without encryption and 8883 for MQTT over TLS (see the last lesson).

**A broker.** Eclipse Mosquitto runs on a laptop or a Raspberry Pi. For a first test, `test.mosquitto.org` is a public broker, but anyone can read and publish there, so never send anything private.

**Libraries.** The sketch uses **ArduinoMqttClient** by Arduino (version 0.1.8, still marked beta; install it from the Library Manager). Many tutorials use PubSubClient, whose author marked it unmaintained in 2026. The default delivery is "at most once" (QoS 0): a message lost on the way is not sent again.

</details>

## Bluetooth Low Energy: advertise, connect, read

BLE talks straight to a phone, with no router. The ESP32 **advertises**: it broadcasts short packets with its name. A phone connects and reads values the ESP32 offers, grouped as **services** that hold **characteristics** (named values). Tap the phone.

```figure
id: ble-advertise-read
kind: interactive
what: An ESP32 on the left with a thermometer whose level can be dragged from -10 to 40 °C, sending advertising rings that carry the name Dopant-Temp. A phone on the right goes through three screens - a scan list with Dopant-Temp, then a connected view with the Environmental Sensing service (0x181A) holding the Temperature characteristic (0x2A6E, read), then the value read back as two bytes (66 08 for 21.50 °C) and the decoded temperature. Tapping the glowing item on the phone (or the button under it) advances; dragging the thermometer changes the stored value, and the phone only shows it after the next read.
teaches: A BLE device announces itself by advertising, a phone connects and reads characteristics inside services, and the value is a few bytes whose meaning is set by the characteristic's standard number.
```

```cpp
#include <BLE.h>                        // the BLE library of ESP32 Arduino core 4.0

static const BLEUUID ESS_UUID("181A");   // Environmental Sensing service
static const BLEUUID TEMP_UUID("2A6E");  // Temperature characteristic
BLECharacteristic tempChr;

void setup() {
  BLE.begin("Dopant-Temp");             // the name the phone sees
  BLEServer server = BLE.createServer();
  BLEService svc = server.createService(ESS_UUID);
  tempChr = svc.createCharacteristic(TEMP_UUID, BLEProperty::Read, BLEPermission::ReadOpen);
  server.start();
  BLE.startAdvertising();
}

void loop() {
  float c = 21.5;                                   // your reading
  int16_t raw = (int16_t)lroundf(c * 100);          // units of 0.01 °C
  uint8_t bytes[2] = {(uint8_t)(raw & 0xFF), (uint8_t)((raw >> 8) & 0xFF)};  // low byte first
  tempChr.setValue(bytes, 2);
  delay(1000);
}
```

<details class="more"><summary>More detail: advertising, the numbers, and old tutorials</summary>

**Advertising.** BLE uses 40 radio channels in the 2.4 GHz band; three are kept for advertising. The device repeats its advertisement at an interval it chooses, from 20 ms upwards: a short interval is found faster, a long one saves power.

**GATT.** The table of services and characteristics is the **GATT** (generic attribute profile); the ESP32 here is the GATT server. Standard ones have 16-bit numbers from the Bluetooth SIG (Special Interest Group): 0x181A is Environmental Sensing and 0x2A6E is Temperature, a signed 16-bit number in units of 0.01 °C. Your own services use random 128-bit numbers.

**Byte order.** The GATT standard sends multi-byte values least significant byte first, so 21.50 °C is 2150 = 0x0866, sent as `66 08`.

**A phone app.** A general BLE scanner app (Espressif's example suggests nRF Connect) lists services and reads values.

**Old tutorials.** Core 4.0 rewrote the BLE library and warns that its interface may still change. Sketches written for core 3.x start with `BLEDevice::init(...)`; Espressif's migration guide maps the old names to the new.

**Bluetooth Classic** (for example the `BluetoothSerial` library, a serial port over Bluetooth) only works on the original ESP32.

</details>

## Wake, send, sleep

The radio draws about 100 mA while listening and up to 240 mA while sending, but in **deep sleep** the chip draws 10 µA. A battery sensor wakes, sends, and sleeps again, so the average current depends on how long it is awake. Drag the next wake-up.

```figure
id: esp32-sleep-battery
kind: interactive
what: A current-against-time trace over two cycles - a tall 100 mA block while awake (labelled join Wi-Fi, read, publish), then a flat 10 µA line in deep sleep until the next wake-up. The learner drags the second wake-up along the time axis to set the interval (10 s to 24 h, log scale, axis not to scale) and the end of the first awake block to set the awake time (0.5 to 10 s). Live read-outs show the average current from the formula on the drawing, the share of charge used awake against asleep as a split bar, and how long a 2000 mAh battery lasts (20 h if it never sleeps).
teaches: Average current is the charge per cycle divided by the cycle time; waking less often or for less time is what makes a battery last, until the sleep current sets the ceiling.
```

```cpp
const uint64_t SLEEP_SECONDS = 600;     // wake every 10 minutes

void setup() {
  // Each wake-up starts here, like a fresh power-on:
  // join Wi-Fi, read the sensor and publish (code from the lessons above).

  esp_sleep_enable_timer_wakeup(SLEEP_SECONDS * 1000000ULL);  // in microseconds
  esp_deep_sleep_start();               // the chip sleeps; the timer restarts it
}

void loop() {}                          // never reached
```

<details class="more"><summary>More detail: the arithmetic, and why your board draws more than 10 µA</summary>

**Average current** = (awake current × awake time + sleep current × sleep time) ÷ cycle time. Awake 2 s at 100 mA, every 600 s, sleeping at 0.010 mA: (2 × 100 + 598 × 0.010) ÷ 600 = 205.98 ÷ 600 = **0.343 mA**. A 2000 mAh battery lasts 2000 ÷ 0.343 ≈ 5826 hours, about **243 days**. Never sleeping at 100 mA, it lasts 20 hours. With an endless interval the 10 µA alone gives 200 000 hours, but the battery's own self-discharge runs out well before that.

**Where the numbers come from.** ESP32 datasheet Table 5-4: transmitting 802.11b at +19.5 dBm, 240 mA; receiving, 95 to 100 mA. Table 4-2: deep sleep with the RTC timer and RTC memory on, 10 µA; light sleep 0.8 mA. The drawing assumes the awake phase averages 100 mA and lasts 2 s; measure your own, because joining Wi-Fi takes longer on some networks.

**The chip is not the board.** The 10 µA is the chip alone. A development board also powers a USB-to-serial chip, a regulator and often a power LED, which can draw far more in sleep. Measure the whole board with a meter in series.

**What survives.** Deep sleep turns off the processor and most memory, and Wi-Fi and Bluetooth connections are dropped, so each wake-up re-joins the network and runs `setup()` again. Mark a variable `RTC_DATA_ATTR` to keep it in the small RTC memory that stays powered.

</details>

## Keep secrets out of your code

The Wi-Fi password only protects the radio hop to your router. Past it, a plain message can be read by the networks it crosses; **TLS** (transport layer security, the lock in https) encrypts it all the way to the broker. And a password typed into a sketch becomes public the moment you push it. Click the link and the files.

```figure
id: esp32-secrets-tls
kind: interactive
what: Top, a path from an ESP32 through a Wi-Fi router and the internet to an MQTT broker. The radio hop wears a padlock (Wi-Fi password); the internet hop has a clickable padlock for TLS and an eavesdropper beside it whose speech bubble shows the plain message (login, password and reading) without TLS and unreadable bytes with it. Bottom, a project folder with sensor.ino, secrets.h and .gitignore; clicking the secrets.h line in .gitignore toggles whether the public repository on the right shows secrets.h with the Wi-Fi password in it.
teaches: Wi-Fi encryption stops at the router, so use TLS for anything that leaves your network, and keep passwords in a separate file that git ignores.
```

<details class="more"><summary>More detail: secrets.h, TLS on the ESP32, and default passwords</summary>

**secrets.h.** Put the passwords in their own file and add the line `secrets.h` to `.gitignore`, so git never uploads it; Arduino's own examples do the same with `arduino_secrets.h`. Commit a `secrets.example.h` with blank values so others know what to fill in.

```cpp
// secrets.h - listed in .gitignore, never committed
#define WIFI_SSID "your-network"
#define WIFI_PASS "your-wifi-password"
#define MQTT_USER "kitchen"
#define MQTT_PASS "a-long-random-password"
```

**If a password was pushed**, GitHub's advice is to revoke or change it first: deleting the file later does not remove it from the history.

**TLS on the ESP32.** Swap `WiFiClient` for `WiFiClientSecure`, give it the server's root certificate with `setCACert(rootCA)`, and connect to port 8883 for MQTT or use an `https://` address. `setInsecure()` skips the certificate check; the header itself calls that "VERY INSECURE".

**Default credentials.** Change any default password on routers, brokers and devices, and give each device its own login. Mosquitto's manual says that once you configure a listener it refuses clients without a username by default, and with no listener it only accepts connections from the same machine.

</details>

## Common mistakes

- **Joining a 5 GHz network.** The original ESP32's Wi-Fi is 2.4 GHz only.
- **A weak supply.** Radio bursts of 240 mA need a supply that can deliver 0.5 A; a thin cable or small regulator can make the board reset.
- **Feeding it 5 V signals.** It is a 3.3 V chip.
- **Trusting 10 µA on a development board.** Measure the whole board in deep sleep.
- **Expecting variables to survive deep sleep.** Each wake-up runs `setup()` again.
- **Passwords in the sketch.** Keep them in `secrets.h`, listed in `.gitignore`.
- **Sending private data to a public test broker.** Anyone can read it.

## Check yourself

<details><summary>1. A phone app you want to use expects Bluetooth Classic, not BLE. Which chip in the ESP32 family do you buy?</summary>

The original ESP32. It is the only one in the family drawing with Bluetooth Classic; the S3, C3, C6, C5 and H2 have only Bluetooth LE, and the S2 has no Bluetooth.
</details>

<details><summary>2. The door switch publishes "open" on home/door. Which of the three subscribers (home/#, home/kitchen/temp, home/+/temp) receive it, and why?</summary>

Only the phone app on home/#, because # matches everything below home. home/kitchen/temp is a different topic, and home/+/temp needs exactly three levels ending in temp, while home/door has two.
</details>

<details><summary>3. A sensor is awake for 1 s at 100 mA every 100 s, and sleeps at 10 µA (0.010 mA) the rest of the time. What is its average current, and roughly how long does a 2000 mAh battery last?</summary>

(1 × 100 + 99 × 0.010) ÷ 100 = 100.99 ÷ 100 ≈ 1.01 mA. 2000 ÷ 1.01 ≈ 1980 hours, about 82 days. Waking every 600 s instead would make it last about six times longer.
</details>

<details><summary>4. Your home Wi-Fi has a strong password. Why can someone still read your MQTT login on its way to a broker on the internet?</summary>

The Wi-Fi password only encrypts the radio hop between the ESP32 and the router. After the router the message crosses other networks in plain text unless the connection to the broker uses TLS.
</details>

<details><summary>5. Your ESP32 web server prints the address 192.168.1.42. A friend in another town types that address into a browser. What happens, and why?</summary>

They do not reach your ESP32. The router handed out that address on your own network, so only devices on the same network can open the page; your friend's 192.168.1.42 is a different device or nothing at all.
</details>

<details><summary>Challenge (uses More detail): 6. Your BLE sensor reads 23.45 °C. Which two bytes does the Temperature characteristic send, in order?</summary>

23.45 °C in units of 0.01 °C is 2345 = 0x0929. Sent low byte first: 29 09.
</details>

## Go deeper

**Buy:** an ESP32 development board such as Espressif's ESP32-DevKitC, or an ESP32-C3 or ESP32-C6 board if you only need Bluetooth LE, plus an I²C temperature sensor.

**Try free first:** [Wokwi](https://wokwi.com) simulates an ESP32 with a virtual Wi-Fi network called Wokwi-GUEST, so you can publish to test.mosquitto.org from the browser.

**Then build:** a battery sensor that wakes every 10 minutes, publishes to Mosquitto on your laptop, and a phone app that subscribes. Measure its sleep current with a meter and compare with the drawing.

**Read:** ESP32 datasheet, section 4.3 (power modes) and Table 5-4 (radio current).

**Next chapter:** the Raspberry Pi, a Linux computer you can wire up.

---
title: "AI on small devices: running a model on a Pi or a microcontroller"
summary: Run a trained model on a microcontroller or a Raspberry Pi. Check that it fits, shrink it to int8, count its multiply-accumulates to estimate the time, and pick the tools and an add-on AI chip.
level: intermediate
minutes: 25
format: lessons
prerequisites: [microcontrollers-arduino, choosing-a-board, raspberry-pi-linux]
needs:
  - flash and SRAM on a microcontroller | microcontrollers-arduino
  - bits and bytes | programming-from-zero
  - the ESP32 and the Raspberry Pi Pico | choosing-a-board
  - a Raspberry Pi as a small Linux computer | raspberry-pi-linux
  - TOPS, and a MAC as two operations | big-picture
reviewed: 2026-11-30
sources:
  - TensorFlow Lite Micro, Embedded Machine Learning on TinyML Systems (David et al., arXiv 2010.08678, 2021) | https://arxiv.org/abs/2010.08678
  - MLPerf Tiny Benchmark (Banbury et al., arXiv 2106.07597, 2021) | https://arxiv.org/abs/2106.07597
  - LiteRT for Microcontrollers overview (Google AI Edge) | https://developers.google.com/edge/litert/microcontrollers/overview
  - LiteRT post-training quantization (Google AI Edge) | https://developers.google.com/edge/litert/models/post_training_quantization
  - LiteRT 8-bit quantization specification (Google AI Edge) | https://developers.google.com/edge/litert/models/quantization_spec
  - LiteRT CompiledModel Python API (Google AI Edge) | https://developers.google.com/edge/litert/next/python
  - TFLM micro_speech example README (yes and no) | https://github.com/tensorflow/tflite-micro/blob/main/tensorflow/lite/micro/examples/micro_speech/README.md
  - TFLM person_detection example README | https://github.com/tensorflow/tflite-micro/blob/main/tensorflow/lite/micro/examples/person_detection/README.md
  - esp-tflite-micro, TensorFlow Lite Micro for Espressif chips (Espressif) | https://github.com/espressif/esp-tflite-micro
  - pico-tflmicro, TensorFlow Lite Micro for the Raspberry Pi Pico (Raspberry Pi) | https://github.com/raspberrypi/pico-tflmicro
  - Edge Impulse documentation | https://docs.edgeimpulse.com/docs
  - Edge Impulse, deploy as an Arduino library | https://docs.edgeimpulse.com/docs/run-inference/arduino-library
  - ONNX Runtime, image classification on a Raspberry Pi | https://onnxruntime.ai/docs/tutorials/iot-edge/rasp-pi-cv.html
  - Raspberry Pi documentation, AI HAT+ | https://www.raspberrypi.com/documentation/accessories/ai-hat-plus.html
  - Raspberry Pi documentation, AI software (Hailo) | https://www.raspberrypi.com/documentation/computers/ai.html
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Arduino Uno Rev3 technical specifications (Arduino documentation source) | https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml
  - RP2040 datasheet (Raspberry Pi) | https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf
  - Raspberry Pi Pico datasheet | https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf
  - ESP32 series datasheet (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
  - ESP32-WROOM-32E module datasheet (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32e_esp32-wroom-32ue_datasheet_en.pdf
  - Raspberry Pi 4 Model B product brief | https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-product-brief.pdf
  - Raspberry Pi 5 product brief | https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-product-brief.pdf
---

## Why this matters

A trained AI model is a long list of numbers and a recipe of multiplications. Squeezing one onto a small board shows the two limits every AI chip is designed around: memory to hold the numbers, and how many multiplications it can do each second.

## What you will be able to do

- Say whether a model fits a board, from its size and number type.
- Count a layer's multiplications and estimate how long it takes.
- Pick the tools to run a model on an ESP32, a Pico or a Pi.

## Run the model where the data is

Using a trained model to get an answer is called **inference**. Done on the device itself, it works without a network, keeps the sound or picture at home, needs no wait for a reply, and saves the battery a radio would spend sending data.

```figure
id: edge-or-cloud
kind: interactive
what: A microphone feeds a small board, which links over Wi-Fi to a cloud server. A block labelled "the model" can be dragged onto the board or onto the server, and the Wi-Fi link can be clicked to cut it. A dot shows what travels over the link (every sound clip, only the answer, or nothing), and four checks turn green or red - works offline, data stays at home, no wait for the network, radio mostly off.
teaches: Running the model on the device keeps working without a network, keeps raw data private, avoids the network wait and lets the radio sleep.
```

<details class="more"><summary>More detail: what the sources say, and when the cloud still wins</summary>

The MLPerf Tiny paper (Banbury et al., 2021) puts it this way: running inference on the device, next to the sensor, "enables greater responsiveness and privacy while avoiding the energy cost associated with wireless communication, which at this scale is far higher than that of compute".

The time from a question to its answer is called **latency**. A cloud model adds the network trip to it, and stops answering when the network is down.

The cloud still wins when the model is too big for any small board, or when the device has power and a reliable network anyway. Many products do both: MLPerf Tiny describes a tiny always-on model that listens for a wake word, and only then wakes a larger processor.

</details>

## Will it fit?

A model's **parameters** are its learned numbers, also called **weights**. Its size is parameters × bytes per parameter: 4 bytes for a 32-bit decimal number (**float32**), 1 byte for an 8-bit whole number (**int8**). A microcontroller holds kilobytes; a Raspberry Pi holds gigabytes.

```figure
id: model-fit-bars
kind: interactive
what: A log-scale bar chart from 1 KB to 16 GB. The top bar is the model, its length dragged by its end to set the number of parameters, with two clickable chips to choose float32 (4 bytes) or int8 (1 byte). Below it, one bar per board shows where its weights would live - Arduino Uno 32 KB flash, Raspberry Pi Pico 2 MB flash, an ESP32 module with 4 MB flash, Raspberry Pi 4 with 4 GB RAM, Raspberry Pi 5 with 8 GB RAM. A dashed line at the model's size crosses every bar, and each board says fits or too big. Marks show the 38,600-parameter keyword model from MLPerf Tiny.
teaches: Model size is parameters times bytes per parameter, and the gap between kilobytes and gigabytes decides which board can hold a model at all.
```

<details class="more"><summary>More detail: the memory of each board, and a real keyword model</summary>

| Board | Weights live in | Working memory | From |
|---|---|---|---|
| Arduino Uno (ATmega328P) | 32 KB flash | 2 KB SRAM | Microchip datasheet, Arduino specs |
| Raspberry Pi Pico (RP2040) | 2 MB flash | 264 KB SRAM | Raspberry Pi datasheets |
| ESP32 on an ESP32-WROOM-32E module | 4 MB flash (8 and 16 MB versions exist) | 520 KB SRAM | Espressif datasheets |
| Raspberry Pi 4 | 1, 2, 3, 4 or 8 GB RAM | (same RAM) | product brief |
| Raspberry Pi 5 | 1, 2, 4, 8 or 16 GB RAM | (same RAM) | product brief |

Memory sizes here use 1 KB = 1,024 bytes, as the datasheets do.

**A real example.** MLPerf Tiny's keyword-spotting model has 38.6 thousand parameters. In float32 that is 38,600 × 4 = 154,400 bytes; in int8 it is 38,600 bytes. Even the int8 version is bigger than the Uno's 32,768 bytes of flash, while the Pico's 2 MB holds it easily. The paper lists its file as 52.5 KB, because a model file also stores the layer layout and other settings, not just the weights.

**Fitting is not only the weights.** On a microcontroller the weights stay in flash, but the numbers passed from layer to layer need SRAM, in a block the runtime calls the **tensor arena**. On a Pi, Linux and your program share the same RAM, so leave room.

</details>

## Shrink it to int8

**Quantization** stores each weight as a whole number from −127 to 127, plus one shared **scale**: weight ≈ whole number × scale. The model becomes 4 times smaller and usually faster on small chips. Accuracy can drop a little, so test it again.

```figure
id: int8-number-line
kind: interactive
what: A number line from minus to plus the largest weight, with eight weights drawn as dots and the int8 grid of 255 evenly spaced values as fine ticks. The orange weight can be dragged; the scale is the largest weight divided by 127, so dragging the orange weight further out stretches every step. A zoomed strip below shows the steps around one chosen weight, its true value, the whole number it is stored as and the value it comes back as, with the rounding error.
teaches: int8 keeps each weight to within half a step, and one large weight makes the steps coarser for all the others.
```

<details class="more"><summary>More detail: the rule LiteRT uses, and how much accuracy you lose</summary>

LiteRT's quantization specification defines real value = (int8 value − zero point) × scale. For weights the zero point is 0 and the int8 values run from −127 to 127. A scale can cover a whole layer or, for image layers, each output channel separately, which keeps one large weight from coarsening the rest.

Google's post-training quantization guide lists full integer quantization as "4x smaller, 3x+ speedup", for CPUs, the Edge TPU and microcontrollers, and warns that "there could be an accuracy loss, particularly for smaller networks". A published example: the MLPerf Tiny keyword model reached 92.2 % accuracy in the authors' experiments, and the quantized reference model 91.6 % on the full test set.

</details>

## Count the work in a dense layer

In a **dense layer** every input connects to every output through one weight. Each weight is used once per answer in a **multiply-accumulate (MAC)**: multiply an input by the weight and add the result to the output's running total. So MACs = inputs × outputs.

```figure
id: dense-mac-grid
kind: interactive
what: A grid of squares with inputs x1, x2 ... along the top and outputs y1, y2 ... down the side; each square is one weight and one MAC. Dragging the grid's bottom-right corner sets the number of inputs (1 to 16) and outputs (1 to 10). Clicking an output row lights the MACs that build that output. Read-outs give MACs, weights, and bytes in int8 and float32.
teaches: A dense layer does exactly one MAC per weight, so its work and its size grow together as inputs times outputs.
```

<details class="more"><summary>More detail: a dense layer for yes and no</summary>

The TFLM micro_speech example turns sound into "49 spectrographic features, each feature consisting of 40 channels of data": 49 × 40 = 1,960 numbers, and answers silence, unknown, yes or no. A single dense layer from those 1,960 numbers to 4 answers would do 1,960 × 4 = **7,840 MACs** per answer and hold 7,840 weights plus 4 **biases** (one number added to each output): 7,844 parameters, 7,844 bytes in int8. The real micro_speech model, under 20 kB, is built differently; this layer is only for practising the count.

Because every weight is used once, a dense layer must read its whole weight list for every answer. That is why memory speed limits layers like this, as the big-picture chapter showed for a large one.

</details>

## Image layers reuse each weight

An image layer slides a small grid of weights, the **kernel**, across the picture: a **convolution**. Each output number takes k × k × input channels MACs, so MACs = out_h × out_w × out_channels × k_h × k_w × in_channels. The few weights are reused everywhere.

```figure
id: conv-mac-window
kind: interactive
what: A 12 × 12 grey input image on the left and its output grid on the right, drawn as a stack of output channels. A 3 × 3 kernel window can be dragged over the input, lighting the one output number it makes. Dragging the window's corner sets the kernel to 1 × 1, 3 × 3 or 5 × 5, and clicking the stack adds or removes output channels (1 to 8). Read-outs give the output size, MACs per output number, total MACs and the number of weights.
teaches: A convolution's work grows with the output size, but its weights do not, so image layers do many MACs with few weights.
```

<details class="more"><summary>More detail: a layer the size of a person detector's input</summary>

MLPerf Tiny's person detector takes a 96 × 96 picture. Take a grey version (1 input channel), a 3 × 3 kernel and 8 output channels. Without a border of padding, a 3-wide window fits in 96 − 3 + 1 = 94 places across, so the output is 94 × 94 × 8.

MACs = 94 × 94 × 8 × 3 × 3 × 1 = **636,192**, from only 3 × 3 × 1 × 8 = **72 weights**: each weight is used 94 × 94 = 8,836 times. A colour picture has 3 input channels, which triples the work to 1,908,576 MACs.

This is the mirror image of a dense layer: little memory, lots of arithmetic.

</details>

## From MACs to milliseconds

Time for one answer ≈ MACs ÷ MACs per second. A microcontroller manages millions of MACs per second; an AI chip manages trillions, because it has thousands of MAC units working side by side. That gap is the reason AI chips exist.

```figure
id: mac-latency-bars
kind: interactive
what: A log-scale time axis from 1 ns to 10 s with one bar per target - Arduino Uno, Pico, ESP32, Raspberry Pi 4, Raspberry Pi 5, and a Raspberry Pi 5 with a 13 TOPS or 26 TOPS AI HAT+. A draggable marker on a MACs-per-answer scale above sets the work, with snap marks for the chapter's dense layer (7,840 MACs) and image layer (636,192 MACs). A dashed line marks 33 ms, one video frame at 30 frames per second; bars past it turn red.
teaches: Time scales as MACs divided by the MAC rate, and an accelerator's peak MAC rate is hundreds of thousands of times a microcontroller's.
```

<details class="more"><summary>More detail: where the rates come from, and real measurements</summary>

The drawing assumes one MAC per clock cycle on one processor core: the Uno at 16 MHz, the Pico at 133 MHz, the ESP32 at 240 MHz, the Pi 4 at 1.8 GHz and the Pi 5 at 2.4 GHz. For the AI HAT+, 13 TOPS ÷ 2 operations per MAC = 6.5 trillion MACs per second, a peak that real models do not reach. Real code can beat one MAC per cycle with instructions that do several at once, or fall far below it.

So measure. Espressif's person detection example takes 4,084 ms per answer on an ESP32 at 240 MHz with plain code, and 380 ms with its tuned ESP-NN code; on the newer ESP32-S3, 2,300 ms and 54 ms. The TFLM paper measured its person detector on a 96 MHz Arm Cortex-M4 at 18,990.8 thousand clock cycles (197.8 ms) with reference code and 4,857.7 thousand (50.6 ms) with optimized code.

</details>

## The tools, and your first AI chip

Train on a computer, convert the model to a small file, then run it with the board's **runtime**: LiteRT for Microcontrollers (formerly TensorFlow Lite Micro) on an ESP32 or Pico; LiteRT or ONNX Runtime on a Pi. Edge Impulse does every step in a browser. The AI HAT+ adds a real AI chip.

```figure
id: deploy-paths
kind: interactive
what: A pipeline from "train on a computer" to "convert and quantize to int8" to a model file, then branching to five targets drawn as boards - Arduino Uno, ESP32 or Pico, Raspberry Pi 4 or 5, and Raspberry Pi 5 with an AI HAT+. Clicking a target lights its path and shows the runtime, where the model is stored, and the first thing to type or install. The Uno's path ends in a cross, too small.
teaches: The same trained model reaches different boards through different runtimes, and an add-on accelerator is one more target, not a different kind of model.
```

<details class="more"><summary>More detail: each tool, the Pi code and the AI HAT+</summary>

**LiteRT for Microcontrollers** "doesn't require operating system support, any standard C or C++ libraries, or dynamic memory allocation", and its core "just fits in 16 KB on an Arm Cortex M3". The model is compiled into your program as a C array stored in flash. Espressif's esp-tflite-micro has hello_world, micro_speech (yes and no) and person_detection examples for ESP32 chips; Raspberry Pi's pico-tflmicro ports it to the Pico (the person detector needs a camera you add).

**Edge Impulse** is a web-based studio to build a dataset, train a model and deploy it, with a free Developer plan. Its Deployment page builds an Arduino library (.zip) that you add with Sketch > Include Library > Add .ZIP Library; it lists the ESP-EYE and ESP32-CAM AI Thinker boards as tested.

**On a Raspberry Pi** (64-bit Raspberry Pi OS), install LiteRT in a virtual environment: `python3 -m venv ai`, `source ai/bin/activate`, `pip install ai-edge-litert numpy`. Then time a model:

```python
# Run a .tflite model once and time it (LiteRT CompiledModel API).
import time
import numpy as np
from ai_edge_litert.compiled_model import CompiledModel

model = CompiledModel.from_file("model.tflite")
inputs = model.create_input_buffers(0)
outputs = model.create_output_buffers(0)

# Change the shape to your model's input.
inputs[0].write(np.zeros((1, 4), dtype=np.float32))

start = time.perf_counter()
model.run_by_index(0, inputs, outputs)
took_ms = (time.perf_counter() - start) * 1000
print("one answer took", round(took_ms, 2), "ms")
print(outputs[0].read(4, np.float32))  # 4 = your model's output size
```

ONNX Runtime does the same job for models in the ONNX format; its tutorial classifies camera images on a Raspberry Pi 3 B.

**The AI HAT+** connects to a Raspberry Pi 5's PCIe port (a fast connection for add-on chips). It carries a Hailo **NPU** (neural processing unit, a chip built for AI layers): 13 TOPS with the Hailo-8L, or 26 TOPS with the Hailo-8. The AI HAT+ 2 has a 40 TOPS Hailo-10H (counted in INT4, 4-bit numbers) with 8 GB of its own memory. The older AI Kit (Hailo-8L) is no longer made. Raspberry Pi's guide installs `dkms`, then `hailo-all`, then `rpicam-apps`, and runs a camera demo with `rpicam-hello -t 0 --post-process-file /usr/share/rpi-camera-assets/hailo_yolov6_inference.json`. Vision models need a camera such as Camera Module 3; an Active Cooler on the Pi 5 is recommended.

</details>

## Common mistakes

- **Counting parameters instead of bytes.** A million float32 parameters is 4 million bytes.
- **Checking only flash.** The weights may fit in flash while the working memory, the SRAM, runs out.
- **Skipping the accuracy test after int8.** Quantize, then measure accuracy again.
- **Treating MACs ÷ rate as a measurement.** It is an estimate; time the real model on the real board.
- **Reading TOPS as your model's speed.** It is the peak, reached only when memory keeps up.

## Check yourself

<details><summary>1. A model has 250,000 parameters. How many bytes is it in float32 and in int8, and which fits in an Arduino Uno's 32 KB of flash or a Pico's 2 MB?</summary>

float32: 250,000 × 4 = 1,000,000 bytes. int8: 250,000 × 1 = 250,000 bytes. Neither fits the Uno's 32,768 bytes. Both fit the Pico's 2 MB (2,097,152 bytes), the int8 one with far more room to spare.
</details>

<details><summary>2. A dense layer has 128 inputs and 10 outputs. How many MACs does it do per answer, and how many bytes do its weights take in int8?</summary>

MACs = inputs × outputs = 128 × 10 = 1,280. Each weight is used once, so there are 1,280 weights: 1,280 bytes in int8 (plus 10 biases).
</details>

<details><summary>3. A convolution makes a 32 × 32 output with 16 output channels, using a 3 × 3 kernel on 8 input channels. How many MACs and how many weights? Roughly how long would it take at 16 million MACs per second?</summary>

MACs = 32 × 32 × 16 × 3 × 3 × 8 = 1,179,648. Weights = 3 × 3 × 8 × 16 = 1,152. Time ≈ 1,179,648 ÷ 16,000,000 ≈ 0.074 s, about 74 ms: too slow for every frame of 30 frames per second video (33 ms each).
</details>

<details><summary>4. A doorbell recognises people with a model on its own board. Name three things it gains over sending the pictures to a cloud model.</summary>

It keeps working when the Wi-Fi is down; the pictures stay in the house; it does not wait for a network reply; and its radio can stay off most of the time, which saves battery. Any three.
</details>

<details><summary>5. A layer's largest weight is 0.254, so its int8 scale is 0.254 ÷ 127 = 0.002. Which whole number stores the weight 0.1, and the weight 0.0031? What happens to 0.0031 if one weight grows to 2.54?</summary>

0.1 ÷ 0.002 = 50, stored as 50 and read back exactly as 0.1. 0.0031 ÷ 0.002 = 1.55, rounded to 2, read back as 0.004 (error 0.0009). With a largest weight of 2.54 the scale becomes 0.02: 0.0031 ÷ 0.02 = 0.155 rounds to 0, so that weight is lost. One large weight coarsens all the others.
</details>

<details><summary>Challenge (uses More detail): 6. Espressif's person detector takes 380 ms per answer on an ESP32 with tuned code and 4,084 ms without. How many answers per second is each, and what does the gap tell you about estimates?</summary>

1 ÷ 0.380 ≈ 2.6 answers per second with tuned code; 1 ÷ 4.084 ≈ 0.24 without, about 10.7 times slower on the same chip and model. The MACs did not change, only the code, so an estimate from MACs and clock speed is a starting point; measure on the board.
</details>

## Go deeper

**Try it:** in Edge Impulse's free plan, train a yes/no keyword model and deploy it to an ESP32 as an Arduino library. Or flash Espressif's person_detection example from esp-tflite-micro to an ESP32-S3-EYE.

**Hold an AI chip:** a Raspberry Pi 5 with an AI HAT+ and Camera Module 3 runs Raspberry Pi's object detection demo.

**Read:** the TFLM and MLPerf Tiny papers under Sources.

**Next part:** logic gates built from transistors, the first step to designing the MAC units yourself.

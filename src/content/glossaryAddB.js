// Glossary additions, abbreviations H to P (merged into the glossary by the lead).

export const GLOSSARY_ADD_B = [
  // ---- Units ----
  { term: 'Hertz', match: ['Hz', 'kHz', 'MHz', 'GHz'], taught: 'waves-and-frequency', def: 'Cycles per second. kHz is a thousand per second, MHz a million and GHz a billion: a 3 GHz processor clock ticks three billion times a second.' },
  { term: 'Bytes and their prefixes', match: ['KB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB'], taught: 'caches-memory-hierarchy', def: 'Memory sizes: KB, MB, GB and TB are thousands, millions, billions and trillions of bytes; KiB, MiB and GiB are the binary versions, 1,024 times the one before.' },
  { term: 'Petaflops', match: ['PFLOPS'], taught: 'gpu-architecture', def: 'Peta floating-point operations per second: a thousand million million (10^15) calculations each second.' },
  { term: 'Megawatt', match: ['MW'], taught: 'power-thermals-efficiency', def: 'A million watts. Whole data centres are measured in megawatts.' },

  // ---- Devices and circuits ----
  { term: 'IC', match: ['IC'], taught: 'big-picture', def: 'IC: integrated circuit, a whole circuit built on one piece of silicon and sold as a single chip.' },
  { term: 'MOS', match: ['MOS'], taught: 'transistors-bjt-mosfet', def: 'Metal-oxide-semiconductor, the layered structure of a MOSFET: a gate over a thin insulator over silicon.' },
  { term: 'NMOS', match: ['NMOS'], taught: 'cmos-logic-gates', def: 'An n-channel MOSFET. It turns on when its gate is high and is used to pull an output down to ground.' },
  { term: 'PMOS', match: ['PMOS'], taught: 'cmos-logic-gates', def: 'A p-channel MOSFET. It turns on when its gate is low and is used to pull an output up to the supply.' },
  { term: 'NPN', match: ['NPN'], taught: 'transistors-bjt-mosfet', def: 'A bipolar transistor type that turns on when a small current flows into its base; current then flows collector to emitter.' },
  { term: 'PNP', match: ['PNP'], taught: 'transistors-bjt-mosfet', def: 'A bipolar transistor type, the mirror of NPN, that turns on when a small current flows out of its base.' },
  { term: 'Noise margin high and low', match: ['NMH', 'NML'], taught: 'transistors-bjt-mosfet', def: 'How much noise a logic high (NMH) or logic low (NML) can pick up before the next gate misreads it.' },
  { term: 'JK flip-flop', match: ['JK'], taught: 'latches-flip-flops', def: 'A flip-flop with two inputs, J to set and K to reset, that toggles when both are 1.' },
  { term: 'LVDS', match: ['LVDS'], taught: 'high-speed-signal-integrity', def: 'Low-voltage differential signalling: a fast link that sends each bit as a small voltage difference on a wire pair.' },
  { term: 'NTC', match: ['NTC'], taught: 'sensors-adc-dac', def: 'Negative temperature coefficient: a thermistor whose resistance falls as it gets hotter.' },
  { term: 'NiMH', match: ['NiMH'], taught: 'power-for-projects', def: 'Nickel-metal hydride, a rechargeable battery type; AA cells of this kind give about 1.2 V each.' },
  { term: 'PDN', match: ['PDN'], taught: 'high-speed-signal-integrity', def: 'Power delivery network: the planes, traces and capacitors that carry power from the supply to a chip.' },
  { term: 'MTBF', match: ['MTBF'], taught: 'clocks-and-timing', def: 'Mean time between failures: the average time before a circuit, such as a synchroniser, fails once.' },

  // ---- Buses and interfaces ----
  { term: 'MOSI and MISO', match: ['MOSI', 'MISO'], taught: 'serial-buses-uart-i2c-spi', def: 'SPI data wires: MOSI is main out, secondary in (to the device); MISO is main in, secondary out (from it).' },
  { term: 'NACK', match: ['NACK'], taught: 'serial-buses-uart-i2c-spi', def: 'Not acknowledge: on I²C, the receiver leaves the line high to say no device answered or it cannot take more.' },
  { term: 'PCI Express', match: ['PCIe', 'PCI'], taught: 'virtual-memory-interrupts-io-buses', def: 'Peripheral Component Interconnect Express: the fast serial bus that connects GPUs, SSDs and cards to a computer.' },
  { term: 'NVMe', match: ['NVMe'], taught: 'virtual-memory-interrupts-io-buses', def: 'Non-Volatile Memory Express: the protocol that lets an SSD talk to the computer over PCIe.' },
  { term: 'HDMI', match: ['HDMI'], taught: 'raspberry-pi-linux', def: 'High-Definition Multimedia Interface: the common cable and connector that carries video and sound to a screen.' },

  // ---- Computers and software ----
  { term: 'MCU', match: ['MCU'], taught: 'microcontrollers-arduino', def: 'Microcontroller unit: a small chip with a processor, memory and pins that runs your program.' },
  { term: 'OS', match: ['OS'], taught: 'raspberry-pi-linux', def: 'Operating system: the software, such as Linux, that runs programs and shares the hardware between them.' },
  { term: 'IP block', match: ['IP'], taught: 'tapeout-economics-open-silicon', def: 'Intellectual property: a ready-made, reusable design block licensed for a chip. Also Internet Protocol in networks.' },
  { term: 'IDM', match: ['IDM'], taught: 'tapeout-economics-open-silicon', def: 'Integrated device manufacturer: a company that both designs its chips and owns the factories that make them.' },
  { term: 'LUI, JAL and JALR', match: ['LUI', 'JAL', 'JALR'], taught: 'instruction-sets-riscv', def: 'RISC-V instructions: LUI loads a constant into the upper bits of a register; JAL and JALR jump and save a return address.' },
  { term: 'PTE', match: ['PTE'], taught: 'virtual-memory-interrupts-io-buses', def: 'Page-table entry: one record in the page table that maps a virtual page to a physical page, with permission bits.' },
  { term: 'PPN', match: ['PPN'], taught: 'virtual-memory-interrupts-io-buses', def: 'Physical page number: the upper bits of a physical address, which choose a page of memory.' },
  { term: 'MIE', match: ['MIE'], taught: 'virtual-memory-interrupts-io-buses', def: 'Machine interrupt enable: the RISC-V status bit that, when 0, turns interrupts off.' },
  { term: 'PLIC', match: ['PLIC'], taught: 'virtual-memory-interrupts-io-buses', def: 'Platform-Level Interrupt Controller: RISC-V hardware that collects many interrupt sources and passes them to the cores.' },
  { term: 'IOMMU', match: ['IOMMU'], taught: 'virtual-memory-interrupts-io-buses', def: 'Input-output memory management unit: translates and limits the addresses that devices use for direct memory access.' },
  { term: 'LSU', match: ['LSU'], taught: 'modern-cpu-microarchitecture', def: 'Load-store unit: the part of a processor that carries out memory reads and writes.' },
  { term: 'NUMA', match: ['NUMA'], taught: 'multicore-coherence-consistency', def: 'Non-uniform memory access: a computer where some memory is closer, and so faster, to a given core than the rest.' },

  // ---- AI ----
  { term: 'LLM', match: ['LLM'], taught: 'ai-workloads-on-hardware', def: 'Large language model: a neural network with billions of parameters that predicts the next word of text.' },
  { term: 'MLP', match: ['MLP'], taught: 'ai-workloads-on-hardware', def: 'Multi-layer perceptron: the part of a transformer layer made of two large matrix multiplications.' },
  { term: 'LSTM', match: ['LSTM'], taught: 'ai-workloads-on-hardware', def: 'Long short-term memory: an older kind of neural network that reads a sequence one step at a time.' },
  { term: 'KV', match: ['KV'], taught: 'ai-workloads-on-hardware', def: 'Key and value: the stored vectors of earlier tokens in a language model, kept in the KV cache.' },
  { term: 'HBM generations', match: ['HBM2', 'HBM3', 'HBM4'], taught: 'memory-systems-for-ai', def: 'Successive generations of high-bandwidth memory; each is faster and denser than the one before.' },
  { term: 'NaN', match: ['NaN'], taught: 'binary-arithmetic-number-formats', def: 'Not a number: a special floating-point value that results from an invalid calculation such as 0 divided by 0.' },
  { term: 'PTQ', match: ['PTQ'], taught: 'numerics-for-ai', def: 'Post-training quantization: shrinking a trained model to fewer bits without training it again.' },
  { term: 'MLIR', match: ['MLIR'], taught: 'ai-compilers-and-software-stack', def: 'Multi-Level Intermediate Representation: a compiler framework that lowers a model through several levels of code.' },
  { term: 'HLO', match: ['HLO'], taught: 'ai-compilers-and-software-stack', def: 'High-level operations: the operator-graph format that the XLA compiler uses for machine-learning programs.' },
  { term: 'ONNX', match: ['ONNX'], taught: 'ai-compilers-and-software-stack', def: 'Open Neural Network Exchange: a file format for moving a trained model between tools.' },
  { term: 'PTX', match: ['PTX'], taught: 'ai-compilers-and-software-stack', def: "Parallel Thread Execution: NVIDIA's assembly-like language for GPU code, which the driver turns into machine code." },
  { term: 'JAX', match: ['JAX'], taught: 'ai-compilers-and-software-stack', def: "A Python library from Google that compiles array code for CPUs, GPUs and TPUs." },
  { term: 'NCCL', match: ['NCCL'], taught: 'interconnect-and-scale-out', def: "NVIDIA Collective Communications Library: software that runs all-reduce and similar steps across many GPUs." },
  { term: 'PUE', match: ['PUE'], taught: 'power-thermals-efficiency', def: 'Power usage effectiveness: a data centre\'s total power divided by the power that reaches its computers.' },

  // ---- Chip making ----
  { term: 'LELE', match: ['LELE'], taught: 'manufacturing-lithography', def: 'Litho-etch-litho-etch: a double-patterning method that prints a dense pattern as two sparser ones.' },
];

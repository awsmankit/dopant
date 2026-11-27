// A generic datasheet in the section order of TI's report SZZA036C, as the reading-datasheets chapter
// lists it. Specification sub-blocks carry the colour of their grade of number.
export const GRADE = {
  absmax: { label: 'Absolute maximum', colour: '#b50f27' },
  recommended: { label: 'Recommended operating', colour: '#b38600' },
  electrical: { label: 'Electrical characteristics', colour: '#2a6b43' },
  timing: { label: 'Timing', colour: '#2457b5' },
  typical: { label: 'Typical graphs', colour: '#8a7a68' },
};

export const PAGES = [
  { id: 'front', short: 'Front page', regions: ['front'] },
  { id: 'rev', short: 'Revisions', regions: ['rev'] },
  { id: 'pins', short: 'Pinout', regions: ['pins'] },
  { id: 'specA', short: 'Specs (1)', regions: ['absmax', 'esd', 'recommended', 'thermal'] },
  { id: 'specB', short: 'Specs (2)', regions: ['electrical', 'timing'] },
  { id: 'typical', short: 'Typical graphs', regions: ['typical'] },
  { id: 'measure', short: 'Test circuits', regions: ['measure'] },
  { id: 'detail', short: 'Description', regions: ['detail'] },
  { id: 'app', short: 'Application', regions: ['app'] },
  { id: 'layout', short: 'Supply, layout', regions: ['layout'] },
  { id: 'mech', short: 'Package, order', regions: ['mech'] },
];

export const REGIONS = {
  front: { title: 'Front page', body: 'Title, features, applications, a short description and a table of packages with body sizes. Read it first to confirm the part is what you think it is.' },
  rev: { title: 'Revision history', body: 'What changed and when. Check that you have the latest revision, and look for a separate errata document: the ATmega328P datasheet says its errata have moved to one.' },
  pins: { title: 'Pin configuration and functions', body: 'A pin diagram for each package and a table of what each pin does: input, output or power.', example: 'ATmega328P, 28-pin DIP: pin 9 is XTAL1, pins 7 and 8 are VCC and GND.' },
  absmax: { grade: 'absmax', title: 'Absolute maximum ratings', body: 'Stress limits. Beyond them the part may be damaged, and operation at them is not implied. Never design near them.', example: 'ATmega328P: 40.0 mA per I/O pin, 200.0 mA through VCC and GND, 6.0 V maximum operating voltage.' },
  esd: { title: 'ESD ratings', body: 'How much static the part survives while being handled (human body and charged device models). Not a reason to skip static precautions.' },
  recommended: { grade: 'recommended', title: 'Recommended operating conditions', body: 'The conditions your circuit should provide for the part to work as specified. Design inside this range; TI uses these limits as the test conditions for the other tables.', example: 'ATmega328P: VCC 1.8 V to 5.5 V, with the speed depending on the supply.' },
  thermal: { title: 'Thermal information', body: 'Thermal resistances such as RθJA and RθJC, used to estimate how hot the die gets.', example: '2N3904: RθJA = 200 °C/W, RθJC = 83.3 °C/W.' },
  electrical: { grade: 'electrical', title: 'Electrical characteristics', body: 'Guaranteed minimum and maximum values under stated conditions, plus typical values that are not promised. Design with the worst-case column.', example: 'ATmega328P at 8 MHz and 5 V: supply current 5.2 mA typical, 9 mA maximum.' },
  timing: { grade: 'timing', title: 'Timing requirements and switching characteristics', body: 'Minimum and maximum times: what the part needs from you, and what it guarantees to deliver.', example: '2N3904 switching times are guaranteed maxima at stated test currents.' },
  typical: { grade: 'typical', title: 'Typical characteristics (graphs)', body: 'Curves of what a typical part does. Read the axes (linear or log) and the conditions first. Not guaranteed unless the caption says so.', example: '1N4148 Figure 1: forward voltage against temperature, one curve per forward current.' },
  measure: { title: 'Parameter measurement information', body: 'The test circuits and waveforms behind the numbers in the tables.' },
  detail: { title: 'Detailed description', body: 'A functional block diagram, how the features work and the operating modes.' },
  app: { title: 'Application and implementation', body: 'Typical application circuits, design requirements and worked design procedures. Often the fastest way to a working circuit.' },
  layout: { title: 'Power supply recommendations and layout', body: 'Decoupling advice and board layout guidelines.' },
  mech: { title: 'Mechanical, packaging and ordering', body: 'Package drawings, land patterns and the table of orderable part numbers.', example: 'ATmega328P-PU: package 28P3 (28-pin, 0.300 inch SPDIP), −40 °C to 85 °C.' },
};

/** First read, as the chapter's figure spec gives it, then the later detailed read. */
export const FIRST_READ = ['front', 'pins', 'absmax', 'recommended', 'electrical', 'app'];
export const DETAILED_READ = ['rev', 'esd', 'thermal', 'timing', 'typical', 'measure', 'detail', 'layout', 'mech'];

/** "Where would you look?" questions, answered by clicking a region. Facts are from the chapter. */
export const QUESTIONS = [
  { q: 'Can I pull 40 mA from an ATmega328P pin all day?', a: 'absmax', why: '40.0 mA is an absolute maximum: a stress limit, not a drive capability. Arduino recommends 20 mA.' },
  { q: 'What supply voltage must my board give the chip?', a: 'recommended', why: 'The operating range, 1.8 V to 5.5 V, is a recommended operating condition.' },
  { q: 'How much supply current should my power budget allow at 8 MHz?', a: 'electrical', why: 'Electrical characteristics: 9 mA maximum. The 5.2 mA typical is not a promise.' },
  { q: 'Which pin does the crystal go to?', a: 'pins', why: 'The pin configuration: XTAL1 is pin 9 and XTAL2 is pin 10 on the DIP.' },
  { q: 'How does a diode’s forward voltage change when it warms up?', a: 'typical', why: 'A typical-characteristics graph, read with its conditions.' },
  { q: 'Which part number do I order for the DIP version?', a: 'mech', why: 'The ordering table: ATmega328P-PU is the 28P3 DIP.' },
  { q: 'How hot will the transistor get at 0.3 W?', a: 'thermal', why: 'Thermal information: RθJA = 200 °C/W, so 25 + 200 × 0.3 = 85 °C.' },
  { q: 'Is my copy of the datasheet the latest?', a: 'rev', why: 'The revision history, plus any separate errata document.' },
];

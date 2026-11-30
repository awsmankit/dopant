// Words and wiring for the line-follower drawings. Every number restates the chapter
// (src/content/project-line-follower.md), whose sources are the TB6612FNG, DRV8833 and TCRT5000
// datasheets, Adafruit's TT motor page and the Arduino Uno specifications.

export const PARTS = [
  {
    id: 'sensors',
    name: 'Infrared sensor bar',
    what: 'Five reflectance sensors, 15 mm apart in this build. Each has an infrared LED and a phototransistor that measures how much light the floor sends back.',
    spec: 'TCRT5000: 950 nm infrared, sees best 2.5 mm above the floor. A Pololu QTR array is a ready-made alternative.',
  },
  {
    id: 'driver',
    name: 'Motor driver (TB6612FNG)',
    what: 'Two H-bridges: four switches around each motor, so a weak 5 V pin can run it forward, backward or stopped, using the battery’s current.',
    spec: 'Motors 4.5 to 13.5 V, up to 1 A each in normal use; logic 2.7 to 5.5 V. The DRV8833 (2.7 to 10.8 V) does the same job.',
  },
  {
    id: 'arduino',
    name: 'Arduino Uno',
    what: 'Reads the five sensors, works out how far off the line the car is, and sets the two motor speeds with PWM.',
    spec: '5 V logic, analog inputs A0 to A5, PWM on pins 3, 5, 6, 9, 10 and 11. Powered from USB (a power bank on the car).',
  },
  {
    id: 'motors',
    name: 'Two geared DC motors',
    what: 'Each drives one wheel through a plastic gearbox that trades speed for force. There is no steering: the car turns by running them at different speeds.',
    spec: '“TT” motor: 3 to 6 V, 1:48 gears. Adafruit measured 160 mA running freely and 1.5 A stalled, at 6 V.',
  },
  {
    id: 'battery',
    name: 'Battery pack, 4 × AA',
    what: 'Powers the motors only, through the driver. Its minus wire joins the shared ground.',
    spec: '6 V with alkaline cells (4 × 1.5 V): inside the motor’s 3 to 6 V and above the driver’s 4.5 V minimum.',
  },
  {
    id: 'caster',
    name: 'Caster',
    what: 'A ball or swivelling wheel under the back of the car. It holds up the third corner and lets the car turn freely.',
    spec: 'Usually in the chassis kit with the motors and wheels.',
  },
  {
    id: 'chassis',
    name: 'Chassis',
    what: 'The plate everything bolts to. A two-wheel-drive kit includes the motors, wheels and caster.',
    spec: 'Any plate works if the sensor bar ends up a few millimetres above the floor.',
  },
];

// Wiring for the wiring drawing. `from` and `to` are anchor names placed by the component's layout.
export const WIRES = [
  { id: 'usb', from: 'bank.out', to: 'uno.usb', color: '#6a4a33', label: 'USB', what: 'The Arduino’s own power: the USB cable from a laptop on the bench, or from a power bank on the car.' },
  { id: 'vm', from: 'bat.plus', to: 'drv.VM', color: '#b50f27', label: 'VM', what: 'Battery plus (6 V) to VM, the driver’s motor supply. Only the motors draw from it.' },
  { id: 'batgnd', from: 'bat.minus', to: 'rail.gnd', color: '#2e1f14', label: 'GND', what: 'Battery minus to the shared ground.' },
  { id: 'drvgnd', from: 'drv.GND', to: 'rail.gnd', color: '#2e1f14', label: 'GND', what: 'Driver ground to the shared ground. Motor current returns to the battery through here.' },
  { id: 'unognd', from: 'uno.GND', to: 'rail.gnd', color: '#2e1f14', label: 'GND', what: 'Arduino ground to the shared ground. Without it the driver cannot tell a HIGH pin from a LOW one: a voltage is only measured against a ground both sides share.' },
  { id: 'uno5v', from: 'uno.5V', to: 'rail.5v', color: '#d9621f', label: '5V', what: 'The Arduino’s 5 V output feeds the low-current parts: the driver’s logic and the sensors.' },
  { id: 'vcc', from: 'rail.5v', to: 'drv.VCC', color: '#d9621f', label: 'VCC', what: 'VCC powers the driver’s logic (2.7 to 5.5 V), not the motors.' },
  { id: 'stby', from: 'uno.D4', to: 'drv.STBY', color: '#2457b5', label: 'D4 → STBY', what: 'Standby. HIGH switches the driver on; LOW turns both motors off.' },
  { id: 'pwma', from: 'uno.D5', to: 'drv.PWMA', color: '#2457b5', label: 'D5 → PWMA', what: 'Left motor speed: analogWrite(5, 0 to 255). Pin 5 is a PWM pin.' },
  { id: 'ain1', from: 'uno.D7', to: 'drv.AIN1', color: '#2457b5', label: 'D7 → AIN1', what: 'Left motor direction, with AIN2. AIN1 HIGH and AIN2 LOW turn it one way; swap them to reverse.' },
  { id: 'ain2', from: 'uno.D8', to: 'drv.AIN2', color: '#2457b5', label: 'D8 → AIN2', what: 'Left motor direction, with AIN1. Both LOW lets the motor coast; both HIGH brakes it.' },
  { id: 'pwmb', from: 'uno.D6', to: 'drv.PWMB', color: '#2a6b43', label: 'D6 → PWMB', what: 'Right motor speed: analogWrite(6, 0 to 255). Pin 6 is a PWM pin.' },
  { id: 'bin1', from: 'uno.D9', to: 'drv.BIN1', color: '#2a6b43', label: 'D9 → BIN1', what: 'Right motor direction, with BIN2.' },
  { id: 'bin2', from: 'uno.D10', to: 'drv.BIN2', color: '#2a6b43', label: 'D10 → BIN2', what: 'Right motor direction, with BIN1.' },
  { id: 'motA', from: 'drv.A', to: 'motL', color: '#8e1f6b', label: 'A01, A02', what: 'Driver outputs A to the left motor’s two wires. If the wheel turns backwards, swap these two wires.' },
  { id: 'motB', from: 'drv.B', to: 'motR', color: '#8e1f6b', label: 'B01, B02', what: 'Driver outputs B to the right motor’s two wires.' },
  { id: 'sens5v', from: 'rail.5v', to: 'bar.5v', color: '#d9621f', label: '5V', what: 'Power for the sensors’ infrared LEDs and phototransistors.' },
  { id: 'sensgnd', from: 'rail.gnd', to: 'bar.gnd', color: '#2e1f14', label: 'GND', what: 'Sensor ground, on the same shared ground.' },
  { id: 'sig', from: 'bar.out', to: 'uno.A', color: '#b38600', label: 'A0 to A4', what: 'Five signal wires, one per sensor, to analog inputs A0 (left sensor) to A4 (right sensor). analogRead gives 0 to 1023.' },
];

// Bring-up order: what to wire and test at each step, and what you should see.
export const BRING_UP = [
  {
    title: 'Power and ground',
    wires: ['usb', 'vm', 'batgnd', 'drvgnd', 'unognd', 'uno5v', 'vcc'],
    text: 'Wheels off the table. With a multimeter, check about 6 V between VM and GND and 5 V between VCC and GND. Check that all grounds are joined.',
  },
  {
    title: 'Left motor',
    wires: ['stby', 'pwma', 'ain1', 'ain2', 'motA'],
    text: 'Upload a test: STBY HIGH, AIN1 HIGH, AIN2 LOW, analogWrite(5, 100). The left wheel should turn forward. If it turns backward, swap its two motor wires.',
  },
  {
    title: 'Right motor',
    wires: ['pwmb', 'bin1', 'bin2', 'motB'],
    text: 'The same test on BIN1, BIN2 and pin 6. Then run both at the same value: the car will not go perfectly straight, and that is normal.',
  },
  {
    title: 'Sensors',
    wires: ['sens5v', 'sensgnd', 'sig'],
    text: 'Print the five analogRead values to the Serial Monitor. Slide the bar across the line: each reading should swing between a floor value and a line value, left sensor on A0.',
  },
  {
    title: 'The loop',
    wires: [],
    text: 'Upload the line follower with a low BASE speed. Calibrate by sliding the car across the line, set it down on the line and raise BASE once it follows.',
  },
];

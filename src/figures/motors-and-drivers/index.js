// Figures for "Motors and motor drivers". The data and maths live in motorsModel.js (tested in
// motorsModel.test.js); shared drawing pieces in motorParts.jsx.
export const figures = {
  'motor-pin-and-kick': {
    chapter: 'motors-and-drivers',
    title: 'A pin, a motor and the kick at switch-off',
    load: () => import('./PinAndKick.jsx'),
  },
  'h-bridge-switches': {
    chapter: 'motors-and-drivers',
    title: 'Four switches turn a motor both ways',
    load: () => import('./HBridge.jsx'),
  },
  'motor-pwm-speed': {
    chapter: 'motors-and-drivers',
    title: 'Duty cycle sets the average voltage, and the speed',
    load: () => import('./PwmSpeed.jsx'),
  },
  'motor-driver-chips': {
    chapter: 'motors-and-drivers',
    title: 'Three driver chips at 1 A',
    load: () => import('./DriverChips.jsx'),
  },
  'servo-pulse-angle': {
    chapter: 'motors-and-drivers',
    title: 'Pulse width sets the servo angle',
    load: () => import('./ServoPulse.jsx'),
  },
  'stepper-step-dir': {
    chapter: 'motors-and-drivers',
    title: 'STEP, DIR and microsteps',
    load: () => import('./StepperStepDir.jsx'),
  },
  'bldc-six-step': {
    chapter: 'motors-and-drivers',
    title: 'An ESC switches three wires in six steps',
    load: () => import('./BldcSixStep.jsx'),
  },
};

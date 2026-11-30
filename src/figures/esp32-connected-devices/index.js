// Figures for "Connected devices: Wi-Fi and Bluetooth with the ESP32".
// Data and maths live in esp32Model.js (tested in esp32Model.test.js).
export const figures = {
  'esp32-radio-family': {
    chapter: 'esp32-connected-devices',
    title: 'One family, different radios',
    load: () => import('./RadioFamily.jsx'),
  },
  'esp32-wifi-join-serve': {
    chapter: 'esp32-connected-devices',
    title: 'Join Wi-Fi, get an address, serve a page',
    load: () => import('./WifiJoinServe.jsx'),
  },
  'mqtt-publish-subscribe': {
    chapter: 'esp32-connected-devices',
    title: 'MQTT: the broker matches topics',
    load: () => import('./MqttPubSub.jsx'),
  },
  'ble-advertise-read': {
    chapter: 'esp32-connected-devices',
    title: 'BLE: advertise, connect, read a value',
    load: () => import('./BleAdvertiseRead.jsx'),
  },
  'esp32-sleep-battery': {
    chapter: 'esp32-connected-devices',
    title: 'Wake, send, sleep: where the battery goes',
    load: () => import('./SleepBattery.jsx'),
  },
  'esp32-secrets-tls': {
    chapter: 'esp32-connected-devices',
    title: 'What leaks, and how to stop it',
    load: () => import('./SecretsTls.jsx'),
  },
};

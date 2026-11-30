import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { BLE_NAME, ESS_UUID, TEMP_UUID, encodeTemperature, decodeTemperature, rawFromBytes, hex2 } from './esp32Model.js';
import { clickable, HALO } from './clickable.js';

// The ESP32 advertises; the phone scans, connects, and reads the Temperature characteristic.
// Dragging the thermometer changes the stored value; the phone only sees it after a read.

const T_MIN = -10;
const T_MAX = 40;
const STAGES = ['Scanning', 'Connected', 'Value read'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export default function BleAdvertiseRead() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const reduced = useReducedMotion();
  const [temp, setTemp] = useState(21.5);
  const [stage, setStage] = useState(0);
  const [read, setRead] = useState(null); // bytes the phone last read

  const enc = encodeTemperature(temp);
  const stale = read && decodeTemperature(read) !== temp;

  const W = narrow ? 360 : 640;
  const H = narrow ? 350 : 330;
  // ESP32 + thermometer
  const ex = narrow ? 104 : 130;
  const ey = narrow ? 120 : 150;
  const thTop = ey - 80;
  const thBot = ey + 60;
  const yOf = (c) => thBot - ((c - T_MIN) / (T_MAX - T_MIN)) * (thBot - thTop);
  const cOf = (y) => T_MIN + ((thBot - y) / (thBot - thTop)) * (T_MAX - T_MIN);
  const thX = narrow ? 24 : 50;

  // phone
  const pw = narrow ? 168 : 220;
  const ph = 300;
  const px = W - pw - (narrow ? 4 : 40);
  const py = narrow ? 30 : 14;
  const sx = px + 10;
  const sw = pw - 20;
  const sy = py + 30;

  const connect = () => {
    setStage(1);
  };
  const doRead = () => {
    setRead(enc.bytes);
    setStage(2);
  };
  const disconnect = () => {
    setStage(0);
    setRead(null);
  };

  const fs = narrow ? 11.5 : 12.5;
  const rowH = narrow ? 34 : 38;
  const mono = 'ui-monospace, Menlo, Consolas, monospace';
  const setT = (c) => setTemp(clamp(Math.round(c * 2) / 2, T_MIN, T_MAX));

  const description = `${BLE_NAME} stores ${temp.toFixed(2)} °C, sent as the raw number ${enc.raw}, bytes ${enc.bytes.map(hex2).join(' ')} (low byte first). Phone: ${STAGES[stage]}${read ? `, last read ${decodeTemperature(read).toFixed(2)} °C` : ''}.`;

  return (
    <FigureFrame
      title="BLE: advertise, connect, read a value"
      kind="interactive"
      hint="Tap the glowing item on the phone to connect and read; drag the thermometer to change the temperature."
      caption="The ESP32 advertises its name until a phone connects. The phone then sees a service holding a characteristic, and reading it returns two bytes that the Temperature standard turns into °C."
      illustrative={`the phone screen is a generic BLE scanner app; advertising and connecting take several radio packets each. ${boardCredits('esp32')}`}
      description={description}
      controls={
        <>
          <Readout label="Stored on the ESP32" value={`${temp.toFixed(2)} °C`} />
          <Readout label="Bytes sent" value={enc.bytes.map(hex2).join(' ')} />
          {stage === 0 && <Button primary onClick={connect}>Connect</Button>}
          {stage >= 1 && <Button primary onClick={doRead}>{stage === 2 ? 'Read again' : 'Read'}</Button>}
          {stage >= 1 && <Button onClick={disconnect}>Disconnect</Button>}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="An ESP32 advertising and a phone reading its temperature">
        {/* advertising rings */}
        {stage === 0 &&
          [0, 1, 2].map((k) => (
            <circle key={k} cx={ex} cy={ey} r={30 + k * 22} fill="none" stroke={ui.blue} strokeWidth="2" opacity={0.5 - k * 0.13}>
              {!reduced && <animate attributeName="r" values={`${30 + k * 22};${52 + k * 22}`} dur="1.6s" repeatCount="indefinite" />}
            </circle>
          ))}
        {stage === 0 && (
          <text x={ex} y={ey + (narrow ? 112 : 104)} textAnchor="middle" fontSize={fs} fill={ui.blue} {...HALO}>
            advertising “{BLE_NAME}”
          </text>
        )}
        {stage > 0 && (
          <g>
            <line x1={ex + 34} y1={ey} x2={px} y2={ey} stroke={ui.ok} strokeWidth="3" strokeDasharray="6 5" />
            <text x={narrow ? ex : (ex + 34 + px) / 2} y={narrow ? ey + 54 : ey - 8} textAnchor="middle" fontSize={fs} fill={ui.ok} {...HALO}>connected</text>
          </g>
        )}

        {/* ESP32 */}
        <g transform={`translate(${ex} ${ey})`}>
          {/* the ESP32-DevKitC standing up, antenna on top */}
          <BoardImage board={BOARD_ART.esp32} x={-21} y={-32} k={1.5} turn={-90} />
          <rect x="-16" y="-7" width="32" height="12" rx="3" fill="#101010" opacity="0.78" />
          <text y="2" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">ESP32</text>
          <rect x="-28" y="17" width="56" height="12" rx="3" fill="#101010" opacity="0.78" />
          <text y="26" textAnchor="middle" fontSize="9" fill="#e8e2d6">GATT server</text>
        </g>

        {/* thermometer */}
        <g>
          <rect x={thX - 6} y={thTop - 6} width="12" height={thBot - thTop + 12} rx="6" fill="#fffaf0" stroke={ui.ink2} />
          <rect x={thX - 3} y={yOf(temp)} width="6" height={thBot - yOf(temp) + 4} fill={ui.bad} />
          <circle cx={thX} cy={thBot + 10} r="9" fill={ui.bad} />
          {[T_MIN, 0, 20, T_MAX].map((c) => (
            <text key={c} x={thX + 10} y={yOf(c) + 4} fontSize="10" fill={ui.ink2}>{c}</text>
          ))}
          <text x={thX} y={thTop - 12} textAnchor="middle" fontSize="10" fill={ui.ink2}>°C</text>
          <DragHandle
            svgRef={svgRef}
            x={thX}
            y={yOf(temp)}
            axis="y"
            label="Temperature at the sensor"
            valueText={`${temp.toFixed(1)} °C`}
            onDrag={({ y }) => setT(cOf(y))}
            onStep={(dir, big) => setT(temp + dir * (big ? 5 : 0.5))}
          />
        </g>

        {/* phone */}
        <rect x={px} y={py} width={pw} height={ph} rx="20" fill="#2b2b2e" />
        <rect x={sx} y={sy} width={sw} height={ph - 50} rx="6" fill="#fffaf0" />
        <text x={sx + 8} y={sy + 18} fontSize={fs} fontWeight="800" fill={ui.ink}>{STAGES[stage]}</text>

        {stage === 0 && (
          <g {...clickable(connect, `Connect to ${BLE_NAME}`)}>
            <rect x={sx + 6} y={sy + 32} width={sw - 12} height={rowH + 6} rx="6" fill="#fff" stroke={ui.accent} strokeWidth="2" className="fk-drag__halo" />
            <text x={sx + 14} y={sy + 50} fontSize={fs} fontWeight="700" fill={ui.ink}>{BLE_NAME}</text>
            <text x={sx + 14} y={sy + 66} fontSize={fs - 1.5} fill={ui.ink2}>tap to connect</text>
          </g>
        )}
        {stage === 0 && (
          <text x={sx + 8} y={sy + 100} fontSize={fs - 1} fill={ui.ink2}>
            <tspan x={sx + 8}>Found by listening for</tspan>
            <tspan x={sx + 8} dy="15">advertisements.</tspan>
          </text>
        )}

        {stage >= 1 && (
          <g>
            <text x={sx + 8} y={sy + 40} fontSize={fs - 1} fill={ui.ink2}>Service</text>
            <text x={sx + 8} y={sy + 56} fontSize={fs} fontWeight="700" fill={ui.ink}>Environmental Sensing</text>
            <text x={sx + 8} y={sy + 71} fontSize={fs - 1} fontFamily={mono} fill={ui.blue}>{ESS_UUID}</text>
            <g {...clickable(doRead, 'Read the Temperature characteristic')}>
              <rect x={sx + 14} y={sy + 80} width={sw - 20} height={rowH + 14} rx="6" fill="#fff" stroke={stage === 1 || stale ? ui.accent : ui.grid} strokeWidth="2" className={stage === 1 || stale ? 'fk-drag__halo' : undefined} />
              <text x={sx + 22} y={sy + 97} fontSize={fs - 1} fill={ui.ink2}>Characteristic</text>
              <text x={sx + 22} y={sy + 113} fontSize={fs} fontWeight="700" fill={ui.ink}>Temperature</text>
              <text x={sx + 22} y={sy + 127} fontSize={fs - 1.5} fontFamily={mono} fill={ui.blue}>{TEMP_UUID}</text>
              <text x={sx + sw - 14} y={sy + 113} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={ui.accent}>READ</text>
            </g>
          </g>
        )}
        {stage === 2 && read && (
          <g>
            <text x={sx + 8} y={sy + 160} fontSize={fs - 1} fill={ui.ink2}>Bytes received</text>
            <text x={sx + 8} y={sy + 178} fontSize={fs + 2} fontFamily={mono} fontWeight="700" fill={ui.ink}>{read.map(hex2).join(' ')}</text>
            <text x={sx + 8} y={sy + 198} fontSize={fs - 1} fill={ui.ink2}>= {rawFromBytes(read)} × 0.01 °C</text>
            <text x={sx + 8} y={sy + 224} fontSize={fs + 6} fontWeight="800" fill={stale ? ui.ink2 : ui.ok}>{decodeTemperature(read).toFixed(2)} °C</text>
            {stale && <text x={sx + 8} y={sy + 242} fontSize={fs - 1.5} fill={ui.bad}>old value: tap READ again</text>}
          </g>
        )}
      </svg>
    </FigureFrame>
  );
}

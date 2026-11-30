import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { eavesdropperSees, publishedFiles } from './esp32Model.js';
import { clickable, HALO } from './clickable.js';

// Top: the Wi-Fi password protects only the radio hop; TLS protects the whole way to the broker.
// Bottom: a password in a file git ignores never reaches the public repository.

const mono = 'ui-monospace, Menlo, Consolas, monospace';

function Lock({ x, y, closed, color }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={closed ? 'M -6 -2 v -6 a 6 6 0 0 1 12 0 v 6' : 'M -6 -2 v -6 a 6 6 0 0 1 12 0 v -3'} stroke={color} strokeWidth="2.5" fill="none" />
      <rect x="-9" y="-2" width="18" height="14" rx="3" fill={color} />
    </g>
  );
}

export default function SecretsTls() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [tls, setTls] = useState(false);
  const [ignored, setIgnored] = useState(false);
  const seen = eavesdropperSees(tls);
  const published = publishedFiles(ignored);
  const leaked = published.includes('secrets.h');

  const W = narrow ? 360 : 680;
  const fs = narrow ? 11.5 : 12.5;
  // path row
  const pathY = 52;
  const X = narrow ? { esp: 34, router: 124, net: 292, broker: 318 } : { esp: 70, router: 230, net: 530, broker: 600 };
  const bubbleY = pathY + 60;
  const bubbleW = narrow ? 300 : 340;
  const bubbleX = narrow ? (W - bubbleW) / 2 : X.net - bubbleW / 2;
  // repo row
  const repoTop = bubbleY + 76;
  const colW = narrow ? W - 24 : (W - 36) / 2;
  const folderX = 12;
  const folderY = repoTop + 10;
  const ghX = narrow ? 12 : 24 + colW;
  const ghY = narrow ? folderY + 150 : folderY;
  const H = ghY + 136;

  const hop2Mid = (X.router + X.broker) / 2;

  return (
    <FigureFrame
      title="What leaks, and how to stop it"
      kind="interactive"
      hint="Click the padlock on the internet link to switch TLS on, and click the secrets.h line in .gitignore."
      caption="The Wi-Fi password only scrambles the radio hop to your router. TLS scrambles everything from the ESP32 to the broker. A password in a file that git ignores never reaches the public repository."
      illustrative="the scrambled bytes are made up to show what encrypted traffic looks like; the login and password are examples."
      description={`TLS is ${tls ? 'on: the eavesdropper sees only scrambled bytes' : `off: the eavesdropper reads "${seen.lines.join(' / ')}"`}. secrets.h is ${ignored ? 'listed in .gitignore, so the public repository shows only ' + published.join(', ') : 'not ignored, so the public repository shows the Wi-Fi password'}.`}
      controls={
        <>
          <Readout label="Internet link" value={tls ? 'TLS: scrambled' : 'plain text'} tone={tls ? 'good' : 'bad'} />
          <Readout label="Password on GitHub" value={leaked ? 'public' : 'not uploaded'} tone={leaked ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Message path with and without TLS, and a repository with and without secrets">
        {/* hops */}
        <line x1={X.esp} x2={X.router} y1={pathY} y2={pathY} stroke={ui.ok} strokeWidth="4" strokeDasharray="7 5" />
        <line x1={X.router} x2={X.broker} y1={pathY} y2={pathY} stroke={tls ? ui.ok : ui.bad} strokeWidth="4" />
        <Lock x={(X.esp + X.router) / 2} y={pathY - 26} closed color={ui.ok} />
        <text x={(X.esp + X.router) / 2} y={pathY + 24} textAnchor="middle" fontSize={fs - 1} fill={ui.ok} {...HALO}>{narrow ? 'Wi-Fi lock' : 'Wi-Fi password (WPA2)'}</text>
        <g {...clickable(() => setTls(!tls), tls ? 'Switch TLS off' : 'Switch TLS on', tls)}>
          <circle cx={hop2Mid} cy={pathY - 22} r="20" fill={tls ? '#e3f1e7' : '#fbe7e2'} stroke={ui.accent} strokeWidth="2" className="fk-drag__halo" />
          <Lock x={hop2Mid} y={pathY - 24} closed={tls} color={tls ? ui.ok : ui.bad} />
        </g>
        <text x={hop2Mid} y={pathY + 24} textAnchor="middle" fontSize={fs - 1} fill={tls ? ui.ok : ui.bad} {...HALO}>{tls ? 'TLS on' : narrow ? 'TLS off: tap lock' : 'TLS off: click the lock'}</text>

        {/* nodes */}
        {[
          ['esp', 'ESP32'],
          ['router', 'Router'],
          ['broker', 'Broker'],
        ].map(([id, name]) => (
          <g key={id}>
            <rect x={X[id] - 28} y={pathY - 14} width="56" height="28" rx="6" fill={id === 'esp' ? '#1f3b5a' : id === 'router' ? '#4a4a50' : ui.ink} />
            <text x={X[id]} y={pathY + 4.5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">{name}</text>
          </g>
        ))}
        {!narrow && <text x={X.net} y={pathY - 10} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} {...HALO}>internet</text>}

        {/* eavesdropper */}
        <g>
          <line x1={X.net} y1={pathY + 4} x2={X.net} y2={bubbleY - 6} stroke={ui.ink2} strokeDasharray="2 3" />
          <rect x={bubbleX} y={bubbleY} width={bubbleW} height="54" rx="10" fill={seen.readable ? '#fbe7e2' : '#fffaf0'} stroke={seen.readable ? ui.bad : ui.grid} strokeWidth="1.5" />
          <text x={bubbleX + 10} y={bubbleY + 16} fontSize={fs - 1.5} fill={ui.ink2}>Someone watching the internet side sees:</text>
          {seen.lines.map((l, i) => (
            <text key={i} x={bubbleX + 10} y={bubbleY + 32 + i * 14} fontSize={narrow ? 10.5 : 11.5} fontFamily={mono} fill={seen.readable ? ui.bad : ui.ink2}>{l}</text>
          ))}
        </g>

        {/* project folder */}
        <text x={folderX} y={folderY - 2} fontSize={fs} fontWeight="800" fill={ui.ink}>Your project folder</text>
        <rect x={folderX} y={folderY + 6} width={colW} height="118" rx="8" fill="#fffaf0" stroke={ui.grid} />
        {['sensor.ino', 'secrets.h', '.gitignore'].map((f, i) => (
          <text key={f} x={folderX + 12} y={folderY + 26 + i * 18} fontSize={fs - 0.5} fontFamily={mono} fill={ui.ink}>{f}</text>
        ))}
        <text x={folderX + (narrow ? 112 : 120)} y={folderY + 44} fontSize={fs - 1.5} fill={ui.ink2}>WIFI_PASS "your-wifi-password"</text>
        <rect x={folderX + 10} y={folderY + 76} width={colW - 20} height="40" rx="5" fill="#2b2b2e" />
        <text x={folderX + 18} y={folderY + 90} fontSize={fs - 2} fill="#b8ad9a">.gitignore</text>
        <g {...clickable(() => setIgnored(!ignored), ignored ? 'Remove secrets.h from .gitignore' : 'Add secrets.h to .gitignore', ignored)}>
          <rect x={folderX + 14} y={folderY + 94} width={colW - 28} height="18" rx="3" fill={ignored ? ui.ok : 'transparent'} stroke={ui.accent} strokeWidth="1.5" strokeDasharray={ignored ? 'none' : '4 3'} className="fk-drag__halo" />
          <text x={folderX + 22} y={folderY + 107} fontSize={fs - 1} fontFamily={mono} fill={ignored ? '#fff' : '#8d8578'}>
            {ignored ? 'secrets.h' : '# click to add: secrets.h'}
          </text>
        </g>

        {/* public repository */}
        <text x={ghX} y={ghY - 2} fontSize={fs} fontWeight="800" fill={ui.ink}>Public repository after git push</text>
        <rect x={ghX} y={ghY + 6} width={colW} height="118" rx="8" fill={leaked ? '#fbe7e2' : '#fffaf0'} stroke={leaked ? ui.bad : ui.ok} strokeWidth="1.5" />
        {published.map((f, i) => (
          <text key={f} x={ghX + 12} y={ghY + 26 + i * 18} fontSize={fs - 0.5} fontFamily={mono} fill={f === 'secrets.h' ? ui.bad : ui.ink}>{f}</text>
        ))}
        <text x={ghX + 12} y={ghY + 96} fontSize={fs - 1} fill={leaked ? ui.bad : ui.ok} fontWeight="700">
          {leaked ? 'Anyone can read your Wi-Fi password.' : 'The password stayed on your computer.'}
        </text>
        <text x={ghX + 12} y={ghY + 112} fontSize={fs - 1.5} fill={ui.ink2}>
          {leaked ? 'Deleting it later is not enough: change it.' : 'Only the code and .gitignore are public.'}
        </text>
      </svg>
    </FigureFrame>
  );
}

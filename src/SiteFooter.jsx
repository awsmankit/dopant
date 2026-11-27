import { PARTS } from './course/curriculum.js';

const REPO = 'https://github.com/awsmankit/dopant';

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__brand">
          <a href="#/" className="footer__name">
            <svg className="brand__mark" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="5" width="14" height="14" rx="2" />
              <path d="M9 2v3M12 2v3M15 2v3M9 19v3M12 19v3M15 19v3M2 9h3M2 12h3M2 15h3M19 9h3M19 12h3M19 15h3" />
            </svg>
            Dopant
          </a>
          <p>
            A dopant is the trace element that turns plain silicon into something useful. This course does the same
            for engineers: from a first circuit to designing an AI chip.
          </p>
        </div>
        <nav className="footer__parts" aria-label="Course parts">
          <p className="footer__head">The course</p>
          <ul>
            {PARTS.map((p) => (
              <li key={p.id}>
                <a href={`#/chapter/${p.chapters[0].id}`}>{p.title}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="footer__notes">
          <p className="footer__head">About the facts</p>
          <p>
            Numbers come from datasheets, standards and published papers, and every chapter lists its sources.
            Simplified drawings say so. Found a mistake? Please report it.
          </p>
          <p>
            <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">Report a mistake</a>
            {' · '}
            <a href={REPO} target="_blank" rel="noreferrer">Source on GitHub</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

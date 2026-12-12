import { EnvironmentPicker } from './environment-picker';

const areas = [
  ['Operations', 'Coordinate people, assets and service records across a tenant workspace.'],
  ['Assurance', 'Keep decisions traceable, scoped and reviewable with deliberate approval boundaries.'],
  ['Connected services', 'Integrate through explicit provider adapters; simulated connections are labelled.'],
];
export default function Home() { return <main className="shell"><header className="topbar"><div className="brand">AVIATION OS</div><div className="header-actions"><EnvironmentPicker/><span className="badge">LOCAL DEVELOPMENT · NOT OPERATIONAL</span></div></header><section className="content"><div className="eyebrow">Aviation organisation workspace</div><h1>One connected view of aviation operations.</h1><p className="lede">Aviation OS is being built as a secure coordination and evidence platform. It does not control aircraft, confer operational authority, or replace approved aviation systems.</p><div className="grid">{areas.map(([title, body]) => <article className="card" key={title}><div className="status">FOUNDATION</div><h2>{title}</h2><p>{body}</p></article>)}</div><p className="footer">Development environment. No production integrations or regulatory approvals are represented here.</p></section></main>; }

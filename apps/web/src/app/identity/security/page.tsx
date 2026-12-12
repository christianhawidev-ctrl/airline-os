import { SecurityPanel } from '../security-panel';
export const dynamic = 'force-dynamic';
export default function IdentitySecurityPage() {
  return <div className="shell"><header className="topbar"><a className="brand" href="/">AVIATION OS</a><span className="badge">Identity security · local workflow</span></header><SecurityPanel /></div>;
}

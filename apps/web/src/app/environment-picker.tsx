'use client';
import { useEffect, useState } from 'react';
const options = [
  ['exterior', 'Exterior aviation'],
  ['interior', 'Interior aviation'],
  ['cockpit', 'Cockpit compact'],
  ['control-centre', 'Aviation control centre'],
  ['executive', 'Executive aviation'],
] as const;
type Environment = (typeof options)[number][0];
export function EnvironmentPicker() {
  const [environment, setEnvironment] = useState<Environment>('exterior');
  useEffect(() => {
    const saved = localStorage.getItem('aos.environment') as Environment | null;
    if (options.some(([id]) => id === saved)) setEnvironment(saved!);
  }, []);
  useEffect(() => { document.documentElement.dataset.environment = environment; }, [environment]);
  function change(value: string) {
    if (!options.some(([id]) => id === value)) return;
    setEnvironment(value as Environment);
    localStorage.setItem('aos.environment', value);
  }
  return <label className="environment-control">Display environment<select aria-label="Display environment" value={environment} onChange={(event) => change(event.target.value)}>{options.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label>;
}

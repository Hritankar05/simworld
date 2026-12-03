import { useEffect, useRef, useState } from 'react';

import { Icon } from './Icon.jsx';
import GradientASCII from './GradientASCII.jsx';
import ScenarioMap from './ScenarioMap.jsx';

export function WorkspaceHeader({ phase, backendOnline, onChangeKey }) {
  const steps = ['Scenario', 'Agents', 'Simulation'];
  const current = { input: 0, review: 1, simulation: 2, paused: 2, completed: 2 }[phase];

  return (
    <header className="workspace-header">
      {phase === 'welcome' && <a className="skip-link" href="#welcome">Skip to content</a>}
      <div className="simworld-logo">
        <img src="/brand/simworld-logo.png" alt="Simworld" width="1362" height="386" />
      </div>
      {current !== undefined && (
        <ol className="workspace-steps" aria-label="Simulation progress">
          {steps.map((step, i) => <li key={step} aria-current={i === current ? 'step' : undefined}>{i > 0 && <Icon name="chevron" size={13} />}{step}</li>)}
        </ol>
      )}
      {onChangeKey ? (
        <button className="connection-button" onClick={onChangeKey}><Icon name="key" size={16} /> Change API key</button>
      ) : phase !== 'welcome' && (
        <span className="connection-status"><i data-state={backendOnline === null ? 'pending' : phase === 'connect' ? 'setup' : 'ready'} />{backendOnline === null ? 'Checking services' : phase === 'connect' ? 'Setup required' : backendOnline ? 'Backend mode' : 'Local proxy mode'}</span>
      )}
      <div className="workspace-header-end">
        <a className="social-link" href="https://github.com/Hritankar05/simworld" aria-label="Simworld on GitHub" title="Simworld on GitHub">
          <Icon name="github" size={21} />
        </a>
        <a className="social-link" href="https://www.linkedin.com/in/hritankardas/" aria-label="Hritankar Das on LinkedIn" title="Hritankar Das on LinkedIn">
          <Icon name="linkedin" size={21} />
        </a>
        <div className="developer-credit">
          <span>Developed by</span>
          <img src="/brand/hritankar-das-signature.png" width="2171" height="724" alt="Hritankar Das" />
        </div>
      </div>
    </header>
  );
}

export function WelcomeScreen({ onBegin }) {
  return (
    <main className="welcome-screen" id="welcome" tabIndex={-1} aria-labelledby="welcome-title">
      <div className="welcome-atmosphere" aria-hidden="true">
        <GradientASCII colors={['#a855f7', '#d5a5ff', '#f1c8ff']} cellSize={14} speed={0.55} dpr={1} />
      </div>
      <div className="welcome-intro" data-enter>
        <h1 id="welcome-title">Simulate how people respond.</h1>
        <p className="screen-description">Give AI agents a scenario. Watch their conversations unfold, introduce a new event, and explore what could happen over the next 24 hours.</p>
        <div className="welcome-actions">
          <button className="btn btn-primary btn-glow btn-lg" data-fluid="think" onClick={onBegin}>
            Start a simulation <Icon name="arrow" />
          </button>
          <span>An NVIDIA API key is required to run a simulation.</span>
        </div>
      </div>
      <ScenarioMap />
    </main>
  );
}

export function KeySetup({ onVerify, checkingServices, onBack }) {
  const title = useRef(null);
  const [draft, setDraft] = useState('');
  const [visible, setVisible] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { title.current?.focus(); }, []);

  async function connect(event) {
    event.preventDefault();
    const key = draft.trim();
    if (!/^nvapi-\S+$/.test(key)) {
      setError('Enter an NVIDIA API key beginning with nvapi-.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      await onVerify(key);
    } catch (error) {
      setError(error.message);
      setChecking(false);
    }
  }

  return (
    <main className="setup-screen">
      <section className="setup-content" aria-labelledby="setup-title">
        <button className="connection-button setup-back" onClick={onBack} disabled={checking}>
          <Icon name="chevron" size={15} /> Back to overview
        </button>
        <h1 id="setup-title" ref={title} tabIndex={-1}>Connect to NVIDIA</h1>
        <p className="screen-description">Paste your NVIDIA API key to create agents and run simulations in Simworld.</p>
        <form className="key-form" onSubmit={connect} noValidate>
          <label htmlFor="nvidia-key">NVIDIA API key</label>
          <div className="key-field">
            <Icon name="key" size={19} />
            <input id="nvidia-key" type={visible ? 'text' : 'password'} placeholder="nvapi-…" value={draft} onChange={e => { setDraft(e.target.value); setError(''); }} required disabled={checking} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={error ? 'key-error key-privacy' : 'key-privacy'} />
            <button type="button" aria-controls="nvidia-key" onClick={() => setVisible(value => !value)}>{visible ? 'Hide' : 'Show'}</button>
          </div>
          {error && <p className="field-error" role="alert" id="key-error">{error}</p>}
          <button className="btn btn-primary btn-glow key-submit" data-fluid="search" aria-busy={checking} disabled={checking || checkingServices || !draft.trim()} type="submit">
            {checking ? 'Verifying key…' : 'Connect and continue'}
            {checking ? <span className="loading-spinner" aria-hidden="true" /> : <Icon name="arrow" />}
          </button>
          <p className="key-privacy" id="key-privacy"><Icon name="lock" size={15} /> Your key is kept in memory for this session.</p>
        </form>
        <a className="get-key" href="https://build.nvidia.com/" target="_blank" rel="noreferrer">Get an NVIDIA API key <Icon name="diagonal" size={15} /></a>
      </section>
    </main>
  );
}

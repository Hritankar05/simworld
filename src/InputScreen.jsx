import { Icon } from './Icon.jsx';
import ScenarioMap from './ScenarioMap.jsx';

const EXAMPLES = [
  'Stock market crash during earnings season',
  'Startup on launch day with server issues',
  'City during a massive blackout',
  'Hospital during a pandemic surge',
  'Courtroom during a high-profile trial',
  'Cruise ship with an onboard mystery',
  'University during final exam week chaos',
  'Small town facing a Category 5 hurricane',
];

export default function InputScreen({ situation, setSituation, onGenerate, isLoading, loadingMsg }) {
  return (
    <main className="input-screen">
      <section className="scenario-compose" aria-labelledby="scenario-title">
        <h1 id="scenario-title">Create a scenario</h1>
        <p className="screen-description">Describe a situation. Simworld generates a roster of agents you can review before the simulation starts.</p>

        <form className="scenario-box" onSubmit={event => { event.preventDefault(); onGenerate(); }}>
          <label htmlFor="scenario-input">Scenario description</label>
          <textarea
            id="scenario-input"
            placeholder="For example, a city faces a blackout during an evening heatwave…"
            value={situation}
            onChange={e => setSituation(e.target.value)}
            disabled={isLoading}
            minLength={10}
            maxLength={5000}
            required
          />
          <div className="scenario-actions">
            {isLoading && <span role="status">{loadingMsg}</span>}
            <button className="btn btn-primary btn-glow" data-fluid="think" aria-busy={isLoading} disabled={situation.trim().length < 10 || isLoading}>
              {isLoading ? 'Generating agents…' : 'Generate agents'}
              {isLoading ? <span className="loading-spinner" aria-hidden="true" /> : <Icon name="arrow" />}
            </button>
          </div>
        </form>

      </section>
      <ScenarioMap signal={situation} />

      <section className="examples-section" aria-labelledby="examples-title">
        <h2 id="examples-title">Try an example</h2>
        <div className="examples-grid">
          {EXAMPLES.map(example => (
            <button key={example} className="example-option" onClick={() => setSituation(example)} aria-pressed={situation === example} disabled={isLoading}>
              {example}<Icon name="diagonal" size={15} />
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}

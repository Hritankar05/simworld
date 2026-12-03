<div align="center">
  <img src="public/brand/simworld-logo.png" alt="Simworld" width="320">
  <h1>Simworld</h1>
  <p><strong>See how AI agents respond when a situation changes.</strong></p>
  <p>React · NVIDIA NIM · FastAPI</p>
</div>

![Simworld welcome screen with a violet ASCII background and an interactive example](docs/screenshots/welcome.jpg)

Write a scenario in plain language. Simworld creates a cast of AI agents with different roles, goals, and personalities. Watch their decisions and conversations unfold, then introduce a new event and see how they adapt.

**Try this scenario**

*A city loses power during a heatwave. The hospital is running on backup power, and nearby cooling centers are filling up.*

## What you can do

1. **Set the scene.** Start with your own situation or select a built-in example.
2. **Review the cast.** Edit agent roles, goals, and traits before launching.
3. **Watch the simulation.** Switch between the Live map and Conversation, or inject a new event while the simulation runs.
4. **Review the results.** Read the 24-hour forecast once it becomes available and export the conversation as a PDF. Forecasts describe possible outcomes within the simulation.

| Agent review | Conversation |
| :--- | :--- |
| ![Agent roster showing roles, goals, and personality traits](docs/screenshots/agent-roster.jpg) | ![Conversation view showing individual agents and the transcript](docs/screenshots/conversation.jpg) |

![Live map showing agent messages, a summary of current events, the transcript, and the forecast](docs/screenshots/live-map.jpg)

*Screenshots use a fictional example and simulated responses.*

## Run locally

You need **Node.js 22.12+**, npm, and an NVIDIA API key. The quickest setup uses the built-in Express proxy.

Open two terminals in the project folder:

| Terminal | Commands |
| --- | --- |
| 1 · NVIDIA proxy | `npm ci` then `npm run proxy` |
| 2 · Web app | `npm run dev` |

Open the address Vite prints, typically `http://localhost:5173`. Select **Start a simulation** and paste your key on the NVIDIA setup screen. The web app keeps the key in memory for the session. [Get an NVIDIA API key](https://build.nvidia.com/).

### Full backend

The React app uses the FastAPI backend when it is reachable and falls back to the proxy otherwise. The full backend adds WebSocket streaming, persistent simulation records, and training tools. See the [backend guide](simworld/README.md) for Docker, PostgreSQL, Redis, and dashboard setup. Copy [the frontend environment template](.env.example) to `.env` if you need custom endpoint URLs.

## Deploy the web demo on Render

Push this release to GitHub, then connect the repository to a [Render Web Service](https://render.com/docs/web-services).

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Runtime | Node |
| Build command | `npm ci && npm run build` |
| Start command | `npm run proxy` |
| Environment variable | `VITE_API_URL=/backend` |

The web service serves the built app and proxies NVIDIA requests on the same domain. Visitors supply their own keys in Simworld. This configuration runs the demo in proxy mode. Use the full backend for persistent simulations or the training dashboard.

## Project layout

| Path | What it contains |
| --- | --- |
| `src/` | React workspace, agent review, live simulation, and PDF export |
| `server.js` | Local Express proxy for NVIDIA inference requests |
| `simworld/backend/` | FastAPI app, simulation engine, and persistence |
| `simworld/dashboard/` | Training monitor |
| `simworld/pipeline/`, `simworld/training/` | Dataset preparation and fine-tuning tools |

Run `npm run lint` to check the frontend and `npm run build` to produce the static bundle.

The animated ASCII background uses [React Bits Gradient ASCII](https://reactbits.dev/backgrounds/gradient-ascii), distributed with its [upstream notice](docs/licenses/react-bits.md).

Samsung One is used when installed locally. Otherwise the app uses the system font.

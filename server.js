import express from 'express';
import cors from 'cors';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const app = express();
const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1';
app.use(cors({ origin: /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ }));
app.use(express.json());

async function forward(req, res, payload, verify = false) {
  const authorization = req.get('Authorization');
  if (!authorization || !/^Bearer nvapi-\S+$/.test(authorization)) {
    return res.status(401).json({ error: 'Paste an NVIDIA API key to continue.' });
  }

  try {
    const response = await fetch(NVIDIA_URL + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(verify ? 12_000 : 60_000),
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: 'NVIDIA could not complete the request.' });
    }
    if (verify) return res.sendStatus(204);
    return res.json(await response.json());
  } catch {
    return res.status(502).json({ error: 'Could not reach NVIDIA. Please try again.' });
  }
}

app.post('/api/nvidia/verify', (req, res) => forward(req, res, {
  model: 'nvidia/nemotron-3.5-bolt-e4b',
  messages: [{ role: 'user', content: 'Reply OK.' }],
  max_tokens: 4,
  stream: false,
  chat_template_kwargs: { enable_thinking: false },
}, true));
app.post('/api/chat', (req, res) => forward(req, res, req.body));

const hosted = Boolean(process.env.PORT);
if (hosted) {
  app.use(express.static(fileURLToPath(new URL('./dist/', import.meta.url))));
}

const port = Number(process.env.PORT || 3001);
const host = hosted ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Simworld listening on http://${host}:${port}`);
});

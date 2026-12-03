/**
 * SIMWORLD API Client — connects React frontend to FastAPI backend.
 *
 * Replaces direct NVIDIA NIM API calls with backend endpoints.
 * Falls back to the old proxy-based API if backend is unreachable.
 */

import { PROXY_URL } from './api.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * Base fetch wrapper with error handling.
 */
async function apiFetch(path, options = {}) {
  const url = `${API_URL}${path}`;
  const config = {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  };

  const response = await fetch(url, config);

  if (!response.ok) {
    let errMsg;
    try {
      const errData = await response.json();
      errMsg = errData.detail || errData.error || JSON.stringify(errData);
    } catch {
      errMsg = await response.text();
    }
    throw Object.assign(new Error(`API ${response.status}: ${errMsg}`), { status: response.status });
  }

  return response.json();
}

// ════════════════════════════════════════════════════════════════════
// Simulations
// ════════════════════════════════════════════════════════════════════

/**
 * Create a new simulation. The backend generates agents automatically.
 * @param {string} situation - The scenario description.
 * @param {string} apiKey - The session NVIDIA credential.
 * @returns {Promise<Object>} - { id, situation, category, status, agents, ... }
 */
export async function createSimulation(situation, apiKey) {
  const body = { situation };
  return apiFetch('/api/simulations', {
    method: 'POST',
    headers: nvidiaHeaders(apiKey),
    body: JSON.stringify(body),
  });
}

/**
 * Start the simulation tick loop on the backend.
 */
export async function startSimulation(id, apiKey, agents) {
  const roster = agents.map(agent => ({
    id: agent.id.startsWith('custom_') ? null : agent.id,
    name: agent.name.trim(),
    role: agent.role.trim(),
    goal: agent.goal,
    personality: agent.personality,
    emotional_state: agent.emotionalState,
    risk_tolerance: agent.riskTolerance,
    color: agent.color,
  }));
  return apiFetch(`/api/simulations/${id}/start`, {
    method: 'POST',
    headers: nvidiaHeaders(apiKey),
    body: JSON.stringify({ agents: roster }),
  });
}

/**
 * Pause a running simulation.
 */
export async function pauseSimulation(id) {
  return apiFetch(`/api/simulations/${id}/pause`, { method: 'POST' });
}

/**
 * Resume a paused simulation.
 */
export async function resumeSimulation(id) {
  return apiFetch(`/api/simulations/${id}/resume`, { method: 'POST' });
}

/**
 * Stop a simulation permanently.
 */
export async function stopSimulation(id) {
  try {
    return await apiFetch(`/api/simulations/${id}/stop`, {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
    });
  } catch (error) {
    if (error.status !== 409) throw error;
    return { status: 'completed', simulation_id: id };
  }
}

/**
 * Get simulation details including agents.
 */
export async function getSimulation(id) {
  return apiFetch(`/api/simulations/${id}`);
}

/**
 * Get paginated tick logs.
 */
export async function getSimulationLogs(id, limit = 100, offset = 0) {
  return apiFetch(`/api/simulations/${id}/logs?limit=${limit}&offset=${offset}`);
}

/**
 * Get 24-hour prediction (requires >= 10 ticks).
 */
export async function getPrediction(id, apiKey) {
  return apiFetch(`/api/simulations/${id}/prediction`, { headers: nvidiaHeaders(apiKey) });
}

// ════════════════════════════════════════════════════════════════════
// Agents
// ════════════════════════════════════════════════════════════════════

/**
 * Get a single agent's details.
 */
export async function getAgent(id) {
  return apiFetch(`/api/agents/${id}`);
}

/**
 * Update an agent's properties (name, role, goal, etc).
 */
export async function updateAgent(id, updates) {
  return apiFetch(`/api/agents/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

/**
 * List all agents in a simulation.
 */
export async function getAgentsBySimulation(simulationId) {
  return apiFetch(`/api/agents/simulation/${simulationId}`);
}

// ════════════════════════════════════════════════════════════════════
// Training
// ════════════════════════════════════════════════════════════════════

/**
 * Get training status for all categories.
 */
export async function getTrainingStatus() {
  return apiFetch('/api/training/status');
}

// ════════════════════════════════════════════════════════════════════
// Health
// ════════════════════════════════════════════════════════════════════

/**
 * Check if the backend is reachable.
 */
export async function checkHealth() {
  try {
    const data = await apiFetch('/health', { signal: AbortSignal.timeout(3500) });
    return { online: true, ...data };
  } catch {
    return { online: false, status: 'unreachable' };
  }
}

function nvidiaHeaders(apiKey) {
  return { Authorization: `Bearer ${apiKey}` };
}

export async function verifyNvidiaKey(apiKey, backendOnline) {
  let response;
  try {
    response = await fetch(`${backendOnline ? API_URL : PROXY_URL}/api/nvidia/verify`, {
      method: 'POST',
      headers: nvidiaHeaders(apiKey),
      signal: AbortSignal.timeout(18_000),
    });
  } catch {
    throw new Error(backendOnline
      ? 'Could not reach the simulation server. Try again.'
      : 'Could not reach the local NVIDIA proxy. Start it with npm run proxy and try again.');
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error('NVIDIA rejected this key. Paste an active API key and try again.');
  }
  if (response.status === 429) {
    throw new Error('NVIDIA is rate limiting requests. Wait a moment and try again.');
  }
  if (!response.ok) {
    throw new Error('Could not verify your key with NVIDIA. Try again.');
  }
}

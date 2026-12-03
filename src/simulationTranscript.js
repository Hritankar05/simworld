export function getDialogue(events) {
  return events
    .filter(event => event.type === 'communication' && event.message?.trim())
    .map(event => {
      // Runs already open during a frontend update may still have formatted messages.
      const legacy = event.message.match(/^💬 → (.+?): "([\s\S]*)"$/u);
      if (!legacy) return event;
      return { ...event, targetAgent: legacy[1], message: legacy[2] };
    });
}

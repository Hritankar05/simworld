import pdfMake from 'pdfmake/build/pdfmake.min.js';
import pdfFonts from 'pdfmake/build/vfs_fonts.js';
import { getDialogue } from './simulationTranscript.js';

pdfMake.addVirtualFileSystem(pdfFonts);

const colors = { ink: '#18231D', muted: '#42544A', accent: '#356146', line: '#CEDBD1', tint: '#EBF3EC' };
const sectionTitle = text => ({ text, style: 'section', headlineLevel: 1 });

export function exportSimulationPdf({ situation, agents, events, tick, prediction }) {
  const dialogue = getDialogue(events);
  const date = new Date();
  const exportedOn = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(date);
  const transcript = [];
  let lastTick;

  for (const entry of dialogue) {
    const startsTick = entry.tick !== lastTick;
    const heading = [
      ...(startsTick ? [{ text: `Tick ${entry.tick}`, style: 'tick' }] : []),
      {
        text: [
          { text: entry.agentName || 'Agent', bold: true },
          { text: entry.targetAgent ? `  to ${entry.targetAgent}` : '', color: colors.muted },
        ],
      },
    ];
    const message = { text: entry.message, margin: [0, 3, 0, 10] };
    // Keep short entries together, but let unusually long messages span pages.
    const estimatedLines = entry.message.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 40)), 0);
    if (estimatedLines < 35) {
      transcript.push({ stack: [...heading, message], unbreakable: true });
    } else {
      transcript.push({ stack: heading, unbreakable: true, headlineLevel: 2 }, message);
    }
    lastTick = entry.tick;
  }

  const factors = prediction?.keyRisks || prediction?.key_factors || [];
  const predictionContent = prediction ? [
    {
      text: [
        prediction.generatedAtTick ? `Generated at tick ${prediction.generatedAtTick}` : '',
        Number.isFinite(prediction.confidence) ? `${prediction.generatedAtTick ? '  /  ' : ''}${Math.round(prediction.confidence * 100)}% confidence` : '',
      ],
      style: 'caption',
      margin: [0, 0, 0, 7],
    },
    { text: prediction.prediction || '' },
    ...(prediction.likelyOutcome ? [{ text: prediction.likelyOutcome, margin: [0, 7, 0, 0] }] : []),
    ...(factors.length ? [{ ul: factors.map(text => ({ text })), margin: [0, 7, 0, 0] }] : []),
  ] : [{ text: 'No prediction was available at the time of export.', color: colors.muted }];

  const definition = {
    info: { title: 'Simworld simulation report', author: 'Simworld', subject: 'Agent conversation and simulation forecast' },
    pageSize: 'A4',
    pageMargins: [46, 60, 46, 52],
    defaultStyle: { font: 'Roboto', fontSize: 10.5, lineHeight: 1.2, color: colors.ink },
    header: {
      margin: [46, 22, 46, 0],
      columns: [
        { text: 'SIMWORLD', color: colors.accent, bold: true, characterSpacing: 1.8, fontSize: 10 },
        { text: 'SIMULATION REPORT', alignment: 'right', color: colors.muted, fontSize: 8 },
      ],
    },
    footer: (currentPage, pageCount) => ({
      margin: [46, 8, 46, 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, x2: 503, y1: 0, y2: 0, lineColor: colors.line }] },
        {
          columns: [
            { text: 'Simworld  /  Conversation archive', color: colors.muted },
            { text: `${currentPage} / ${pageCount}`, alignment: 'right', color: colors.muted },
          ],
          fontSize: 8,
          margin: [0, 8, 0, 0],
        },
      ],
    }),
    content: [
      { text: 'Simulation conversation', style: 'title' },
      { text: exportedOn, style: 'caption', margin: [0, 3, 0, 15] },
      {
        table: { widths: ['*', '*', '*'], body: [[
          { stack: [{ text: String(tick), style: 'metric' }, { text: 'Ticks', style: 'caption' }] },
          { stack: [{ text: String(agents.length), style: 'metric' }, { text: 'Agents', style: 'caption' }] },
          { stack: [{ text: String(dialogue.length), style: 'metric' }, { text: 'Messages', style: 'caption' }] },
        ]] },
        layout: {
          fillColor: () => colors.tint,
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 13,
          paddingRight: () => 13,
          paddingTop: () => 8,
          paddingBottom: () => 8,
        },
      },
      sectionTitle('Scenario'),
      { text: situation },
      sectionTitle('Agent roster'),
      ...agents.map(agent => ({
        text: [{ text: agent.name, bold: true }, { text: agent.role ? `  /  ${agent.role}` : '', color: colors.muted }],
        margin: [0, 0, 0, 5],
      })),
      sectionTitle('24-hour prediction'),
      ...predictionContent,
      sectionTitle('Conversation transcript'),
      ...(transcript.length ? transcript : [{ text: 'No messages had been posted at the time of export.', color: colors.muted }]),
    ],
    styles: {
      title: { fontSize: 30, bold: true, lineHeight: 1 },
      section: { fontSize: 15, bold: true, color: colors.accent, margin: [0, 16, 0, 6] },
      tick: { fontSize: 9, bold: true, color: colors.accent, margin: [0, 9, 0, 5] },
      caption: { fontSize: 9, color: colors.muted },
      metric: { fontSize: 17, bold: true, lineHeight: 1, margin: [0, 0, 0, 3] },
    },
    pageBreakBefore: (node, followingNodes) => Boolean(node.headlineLevel && followingNodes.length === 0),
  };

  const dateStamp = date.toLocaleDateString('sv-SE');
  return new Promise(resolve => {
    pdfMake.createPdf(definition).download(`simworld-conversation-${dateStamp}.pdf`, resolve);
  });
}

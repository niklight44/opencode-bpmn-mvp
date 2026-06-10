#!/usr/bin/env node
import fs from 'node:fs/promises';
import BpmnModdle from 'bpmn-moddle';

const filePath = process.argv[2];

if (!filePath) {
  console.error('Usage: node scripts/validate-bpmn.mjs <file.bpmn>');
  process.exit(2);
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function idOf(ref) {
  if (!ref) return undefined;
  if (typeof ref === 'string') return ref;
  return ref.id;
}

const xml = await fs.readFile(filePath, 'utf8');
const moddle = new BpmnModdle();
const errors = [];
const warningsOut = [];

let definitions;
try {
  const result = await moddle.fromXML(xml);
  definitions = result.rootElement;
  for (const warning of result.warnings ?? []) {
    warningsOut.push(warning.message ?? String(warning));
  }
} catch (error) {
  console.error(JSON.stringify({
    ok: false,
    file: filePath,
    fatal: 'XML/BPMN parse failed',
    message: error.message,
  }, null, 2));
  process.exit(1);
}

if (definitions.$type !== 'bpmn:Definitions') {
  errors.push(`Root element must be bpmn:Definitions, got ${definitions.$type}`);
}

const rootElements = asArray(definitions.rootElements);
const processes = rootElements.filter((el) => el.$type === 'bpmn:Process');

if (processes.length === 0) {
  errors.push('No bpmn:Process found');
}

const allElements = [];
const ids = new Map();

function visit(element) {
  if (!element || typeof element !== 'object') return;
  if (element.id) {
    allElements.push(element);
    ids.set(element.id, (ids.get(element.id) ?? 0) + 1);
  }
  for (const key of ['flowElements', 'artifacts', 'laneSets', 'lanes', 'childLaneSet']) {
    const children = asArray(element[key]);
    for (const child of children) visit(child);
  }
}

for (const root of rootElements) visit(root);

for (const [id, count] of ids.entries()) {
  if (count > 1) errors.push(`Duplicate id: ${id}`);
}

const idSet = new Set(ids.keys());
const flowNodes = [];
const sequenceFlows = [];

for (const process of processes) {
  const flowElements = asArray(process.flowElements);
  for (const element of flowElements) {
    if (element.$type === 'bpmn:SequenceFlow') sequenceFlows.push(element);
    if (['bpmn:StartEvent', 'bpmn:EndEvent', 'bpmn:Task', 'bpmn:UserTask', 'bpmn:ServiceTask', 'bpmn:ManualTask', 'bpmn:BusinessRuleTask', 'bpmn:ScriptTask', 'bpmn:SendTask', 'bpmn:ReceiveTask', 'bpmn:ExclusiveGateway', 'bpmn:ParallelGateway', 'bpmn:InclusiveGateway', 'bpmn:EventBasedGateway', 'bpmn:SubProcess', 'bpmn:CallActivity'].includes(element.$type)) {
      flowNodes.push(element);
    }
  }

  const starts = flowElements.filter((el) => el.$type === 'bpmn:StartEvent');
  const ends = flowElements.filter((el) => el.$type === 'bpmn:EndEvent');
  if (starts.length === 0) errors.push(`Process ${process.id} has no start event`);
  if (ends.length === 0) errors.push(`Process ${process.id} has no end event`);
}

for (const flow of sequenceFlows) {
  const sourceId = idOf(flow.sourceRef);
  const targetId = idOf(flow.targetRef);
  if (!sourceId) errors.push(`SequenceFlow ${flow.id} has no sourceRef`);
  if (!targetId) errors.push(`SequenceFlow ${flow.id} has no targetRef`);
  if (sourceId && !idSet.has(sourceId)) errors.push(`SequenceFlow ${flow.id} sourceRef not found: ${sourceId}`);
  if (targetId && !idSet.has(targetId)) errors.push(`SequenceFlow ${flow.id} targetRef not found: ${targetId}`);
}

for (const node of flowNodes) {
  const incoming = asArray(node.incoming);
  const outgoing = asArray(node.outgoing);
  if (node.$type !== 'bpmn:StartEvent' && incoming.length === 0) {
    errors.push(`${node.$type} ${node.id} has no incoming flow`);
  }
  if (node.$type !== 'bpmn:EndEvent' && outgoing.length === 0) {
    errors.push(`${node.$type} ${node.id} has no outgoing flow`);
  }
}

const diagrams = asArray(definitions.diagrams);
if (diagrams.length === 0) {
  errors.push('No bpmndi:BPMNDiagram found');
} else {
  const planes = diagrams.flatMap((diagram) => asArray(diagram.plane));
  const planeElements = planes.flatMap((plane) => asArray(plane.planeElement));
  const diByElement = new Set(planeElements.map((di) => idOf(di.bpmnElement)).filter(Boolean));

  for (const node of flowNodes) {
    if (!diByElement.has(node.id)) errors.push(`Missing BPMNShape DI for ${node.id}`);
  }
  for (const flow of sequenceFlows) {
    if (!diByElement.has(flow.id)) errors.push(`Missing BPMNEdge DI for ${flow.id}`);
  }
}

const report = {
  ok: errors.length === 0,
  file: filePath,
  counts: {
    processes: processes.length,
    flowNodes: flowNodes.length,
    sequenceFlows: sequenceFlows.length,
    diagrams: diagrams.length,
  },
  warnings: warningsOut,
  errors,
};

console.log(JSON.stringify(report, null, 2));
process.exit(errors.length === 0 ? 0 : 1);

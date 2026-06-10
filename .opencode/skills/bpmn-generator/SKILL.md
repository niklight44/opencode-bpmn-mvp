---
name: bpmn-generator
description: Generate, validate, and iteratively repair BPMN 2.0 XML diagrams from natural-language process descriptions. Use for BPMN hypothesis checks, Camunda/Flowable/bpmn-js compatible process drafts, and process modeling experiments.
license: MIT
compatibility: opencode
metadata:
  domain: bpmn
  output: bpmn-xml
  validation: bpmn-moddle
---

# BPMN Generator Skill

## Goal

Turn a natural-language process description into valid, editable BPMN 2.0 XML with diagram interchange layout, then validate and repair it until it can be opened by BPMN-compatible tools such as Camunda Modeler, bpmn-js, or Flowable Modeler.

This skill is intended for hypothesis testing: can an OpenCode agent reliably create BPMN diagrams from requirements without a LangGraph node chain?

## When to use

Use this skill when the user asks to:

- generate BPMN or `.bpmn` files;
- convert a process description, ToR fragment, user story, or business flow into BPMN;
- create a BPMN draft for Camunda, Flowable, Zeebe, or bpmn-js;
- validate, repair, simplify, or refactor BPMN XML;
- compare natural-language process requirements against a generated BPMN diagram.

Do not use this skill for Mermaid, PlantUML, UML sequence diagrams, or GraphQL operations unless the task explicitly asks to convert them into BPMN.

## Default assumptions

If the user does not specify details, use these defaults:

- BPMN version: BPMN 2.0 XML.
- Engine target: pure BPMN 2.0, no vendor extensions.
- Executability: `isExecutable="false"`.
- Diagram style: one main process in one horizontal row, left-to-right layout.
- Participants: no pools/lanes unless roles or organizations are explicitly important.
- Unknown decisions: model as `exclusiveGateway` with clearly named outgoing sequence flows.
- Parallel work: model with paired `parallelGateway` split/join.
- Error/exception branches: use explicit task/gateway/end-event branches unless engine-specific boundary events are requested.

## Required output contract

For every generation task, produce:

1. A short process summary.
2. The BPMN XML as a `.bpmn` file or a fenced `xml` block.
3. A validation report with:
   - XML parse result;
   - BPMN structural checks;
   - diagram interchange checks;
   - remaining assumptions or gaps.
4. A compact element map: human step → BPMN element id.

When editing a repo, prefer writing the output to `generated/<process-name>.bpmn` or the path requested by the user.

## BPMN XML requirements

The generated file must include:

- `bpmn:definitions` root element.
- BPMN model namespace: `http://www.omg.org/spec/BPMN/20100524/MODEL`.
- BPMN DI namespace: `http://www.omg.org/spec/BPMN/20100524/DI`.
- DC namespace: `http://www.omg.org/spec/DD/20100524/DC`.
- DI namespace: `http://www.omg.org/spec/DD/20100524/DI`.
- At least one `bpmn:process`.
- At least one `bpmn:startEvent`.
- At least one `bpmn:endEvent`.
- All `bpmn:sequenceFlow` elements must have valid `sourceRef` and `targetRef`.
- Every flow node id must be unique and stable.
- Every flow node except start events must have incoming flow, unless it is an attached boundary event.
- Every flow node except end events must have outgoing flow.
- `bpmndi:BPMNDiagram`, `bpmndi:BPMNPlane`, `bpmndi:BPMNShape`, and `bpmndi:BPMNEdge` elements for visual import.
- `dc:Bounds` for every visible shape.
- `di:waypoint` entries for every visible sequence flow.

## Naming conventions

Use deterministic ids:

- Process: `Process_<PascalCaseName>`.
- Start events: `StartEvent_<Meaning>`.
- End events: `EndEvent_<Meaning>`.
- User tasks: `UserTask_<VerbObject>`.
- Service tasks: `ServiceTask_<VerbObject>`.
- Manual tasks: `ManualTask_<VerbObject>`.
- Business rule tasks: `BusinessRuleTask_<VerbObject>`.
- Gateways: `Gateway_<QuestionOrSplitName>`.
- Sequence flows: `Flow_<Source>_To_<Target>`.
- DI ids: `<ElementId>_di`.

Keep ids ASCII-only. Put human-readable Russian or English names in the `name` attribute.

## Modeling rules

### Tasks

Choose the most specific standard BPMN task type that fits:

- human UI/action → `bpmn:userTask`;
- automated integration/API/check → `bpmn:serviceTask`;
- manual offline action → `bpmn:manualTask`;
- decision table/rule evaluation → `bpmn:businessRuleTask`;
- generic step → `bpmn:task`.

### Events

Use a single none start event for simple processes unless the trigger matters.
Use named end events for meaningful outcomes, for example `Заявка одобрена`, `Заявка отклонена`, `Требуется ручная проверка`.

### Gateways

Use:

- `exclusiveGateway` for either/or business decisions;
- `parallelGateway` for true parallel execution;
- `inclusiveGateway` only when several optional branches may be active at once;
- event-based gateways only when the next path depends on which event occurs first.

For an exclusive gateway, give every outgoing flow a clear `name` such as `Да`, `Нет`, `Ошибка`, `Нужно уточнение`.

### Conditions

If `isExecutable="false"`, flow names are usually enough.
If `isExecutable="true"` or a target engine is specified, add `bpmn:conditionExpression` where useful, but do not invent implementation-specific expressions unless the user provided them.

### Pools, lanes, and message flows

Add `bpmn:collaboration`, `bpmn:participant`, pools, lanes, and `bpmn:messageFlow` only when the process crosses clear organizational boundaries, for example customer ↔ bank ↔ external scoring service.

For a first MVP hypothesis, prefer a single process without collaboration unless roles are central to the test.

### Layout

Use simple left-to-right layout:

- Start event at x=160, y=120.
- Tasks: width 120, height 80.
- Gateways: width 50, height 50.
- End events: width 36, height 36.
- Horizontal step spacing: 170-220 px.
- Branch y offsets: +120 / -120 px.

Keep diagrams readable rather than visually perfect. Do not omit DI.

## Validation workflow

After generating or editing BPMN:

1. Parse XML.
2. Check `bpmn:definitions` root.
3. Check unique ids.
4. Check every sequence flow has existing source and target.
5. Check start/end events exist.
6. Check non-start/non-boundary flow nodes have incoming flows.
7. Check non-end flow nodes have outgoing flows.
8. Check DI exists for all visible flow nodes and sequence flows.
9. If a validator script exists, run it.
10. If validation fails, repair the BPMN and repeat once or twice.

Prefer using `scripts/validate-bpmn.mjs` from this skill if available. If the current project does not have dependencies installed, ask the user before installing packages, or provide the command they can run manually.

## Self-repair strategy

When validation fails:

- Do not rewrite the whole diagram unless the structure is deeply inconsistent.
- Fix missing ids, refs, incoming/outgoing lists, DI shapes, and DI edges first.
- Then fix modeling issues such as unpaired parallel gateways or ambiguous branch joins.
- Preserve the original user intent and step names.
- Report what changed.

## Hypothesis evaluation checklist

For OpenCode BPMN experiments, evaluate each run using this table:

| Check | Pass criteria |
|---|---|
| Parseability | BPMN XML parses without fatal XML errors |
| Visual import | BPMN opens in modeler with shapes and edges visible |
| Structural consistency | No dangling sequence flows, missing start/end, or unreachable main steps |
| Requirement coverage | Each user-described step appears in the element map |
| Decision clarity | Gateways have named branches |
| Repair ability | Agent can fix validation errors after feedback |
| Determinism | Re-running with same prompt produces similar structure and ids |

## Prompt pattern

When using this skill, structure work like this:

```text
Task: Generate BPMN 2.0 XML.
Input process: <user process description>
Target: pure BPMN 2.0 / Camunda 8 / Camunda 7 / Flowable / bpmn-js.
Output path: generated/<name>.bpmn.
Validation: parse + structural checks + DI checks.
Constraints: keep ids deterministic; include diagram interchange; no vendor extensions unless requested.
```

## Minimal output example

The final BPMN should be more complete than this skeleton, but it must follow the same basic shape:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
                  id="Definitions_Example"
                  targetNamespace="http://example.com/bpmn">
  <bpmn:process id="Process_Example" name="Example process" isExecutable="false">
    <bpmn:startEvent id="StartEvent_RequestReceived" name="Request received">
      <bpmn:outgoing>Flow_Start_To_Check</bpmn:outgoing>
    </bpmn:startEvent>
    <bpmn:task id="Task_CheckRequest" name="Check request">
      <bpmn:incoming>Flow_Start_To_Check</bpmn:incoming>
      <bpmn:outgoing>Flow_Check_To_End</bpmn:outgoing>
    </bpmn:task>
    <bpmn:endEvent id="EndEvent_Done" name="Done">
      <bpmn:incoming>Flow_Check_To_End</bpmn:incoming>
    </bpmn:endEvent>
    <bpmn:sequenceFlow id="Flow_Start_To_Check" sourceRef="StartEvent_RequestReceived" targetRef="Task_CheckRequest" />
    <bpmn:sequenceFlow id="Flow_Check_To_End" sourceRef="Task_CheckRequest" targetRef="EndEvent_Done" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_Example">
    <bpmndi:BPMNPlane id="BPMNPlane_Example" bpmnElement="Process_Example">
      <bpmndi:BPMNShape id="StartEvent_RequestReceived_di" bpmnElement="StartEvent_RequestReceived">
        <dc:Bounds x="160" y="142" width="36" height="36" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_CheckRequest_di" bpmnElement="Task_CheckRequest">
        <dc:Bounds x="260" y="120" width="120" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="EndEvent_Done_di" bpmnElement="EndEvent_Done">
        <dc:Bounds x="450" y="142" width="36" height="36" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="Flow_Start_To_Check_di" bpmnElement="Flow_Start_To_Check">
        <di:waypoint x="196" y="160" />
        <di:waypoint x="260" y="160" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_Check_To_End_di" bpmnElement="Flow_Check_To_End">
        <di:waypoint x="380" y="160" />
        <di:waypoint x="450" y="160" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>
```

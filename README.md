# OpenCode BPMN Generator Skill

Install into a project by copying `.opencode/skills/bpmn-generator/SKILL.md` into the repository.

Optional validator:

```bash
npm install --save-dev bpmn-moddle
node .opencode/skills/bpmn-generator/scripts/validate-bpmn.mjs generated/example.bpmn
```

The skill is designed for hypothesis testing: whether OpenCode can generate valid BPMN 2.0 XML with diagram interchange and repair it after validation feedback.

Use the bpmn-generator skill.

Generate BPMN 2.0 XML for this process:

A client submits a credit application. The system checks the application completeness. If data is missing, the client is asked to clarify it and the process ends as "Needs clarification". If data is complete, the system performs scoring. If scoring passes, a manager reviews the application. The manager either approves or rejects it. If scoring fails, the application is rejected automatically.

Target: pure BPMN 2.0, no vendor extensions.
Output path: generated/credit-application.bpmn.
Validation: parse + structural checks + DI checks.

# Taste

## Communication
- Communicates in Indonesian (Bahasa Indonesia); expects responses in Indonesian. Confidence: 0.95
- Delegates feature scoping to the assistant: phrases requests like "isinya menurut kamu apa saja" / "coba analisis ... apalagi yang sebaiknya ditampilkan" and expects the assistant to propose additional content, analysis, and features beyond the literal ask. Confidence: 0.7

## Workflow
- Prefers adding new features as new API endpoints/components/files rather than modifying existing working code; if existing code was changed, expects it to be reverted to its original state. Confidence: 0.8

## Coding Style
- Type/interface definitions used inside React components should be placed at module scope (outside the component function), not inside the function body, to avoid re-declaration on every render. Confidence: 0.5

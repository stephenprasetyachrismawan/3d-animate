# 3d-animate

Animate your character with no AI.

## Viewer-Driven blueprint

The repository now includes the implementation blueprint for the proposed
viewer-driven interactive animation platform. It covers the modular runtime,
mathematical character model, atomic actions, viewer avatars, AI Game Master,
TTS narrator, dynamic story continuity, episodes and seasons, persistence,
validation, and runtime testing.

- [AI-agent specification (JSON)](docs/viewer-driven/Viewer-Driven-Agent-v3.json)
- [AI-agent specification (PDF)](docs/viewer-driven/Viewer-Driven-Agent-v3.pdf)

The JSON file is the machine-readable source of truth. Each record has a
stable `id`, explicit `refs`, and structured contracts or rules. The PDF is a
portable review copy with one JSON record per page. The specification is a
design artifact and does not claim that the runtime has been implemented yet.

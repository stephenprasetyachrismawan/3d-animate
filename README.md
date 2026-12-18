# 3d-animate

Animate your character with no AI.

## Luna Studio

Use Node.js 24.2 or later and a WebGL 2 browser. From the repository root run
```sh
npm ci
npm run studio
```

Open [Simulator](http://127.0.0.1:5180/simulator) for isolated scenarios,
[Studio](http://127.0.0.1:5180/studio) for the local stage,
[Output](http://127.0.0.1:5180/output) for a clean 16:9 view,
[Character Lab](http://127.0.0.1:5180/) for poses or
[the room](http://127.0.0.1:5180/?room) for local autonomous behavior.
Studio serves the production build on loopback. Run one instance per database.
The optional Vite dev server supports Simulator, Character Lab and the room.
See [the simulator guide](docs/simulator.md) for controls, measurements and limits.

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

## Phase 01 prototype

Run with Node.js 24 or later. No dependencies or GPU required.

```sh
node apps/simulator/main.mts
node --test tests/world.test.mts
```

The simulator checks Luna's manifest and chibi proportions, then prints her
position after 60 fixed steps (one simulated second). Seed 42 sets the starting
depth. Velocity is measured in world units per second. The prototype supports
package version 1.0.0 and the humanoid-chibi-v1 rig identifier. Skeletons and
visual rendering belong to phase 02.

## Character Lab

Run `npm ci` and `npm run dev`, then open the local Vite URL in a WebGL 2
browser. Choose Santai (idle), Menyapa (wave) or Jalan (walk in place).
Drag to orbit and scroll to zoom. Run `npm test` for simulation and pose tests.

## Luna's room

Use the Masuk ruangan link in Character Lab. Click the apple or select
Ambil apel to pick it up, then Kembalikan apel to put it back. Jeda
pauses the sequence. This local demo uses a fixed path and a two-link
arm solver.

Select Duduk to sit or Tidur to nap on the rug. Luna puts down a held
apple first. Makan picks up the apple if needed and takes one bite. Return
the remaining fruit to the table to replenish it for the next meal.

Mandiri enables local decisions without a model service. The four meters
show energy, hunger, social need and curiosity on a 0-100 scale. Higher
hunger means Luna needs food. Jeda freezes activity and decisions. Manual
commands disable Mandiri. Transfers and meals finish before new commands.

The browser saves needs, autonomous mode, the last completed apple location
and whether Luna has eaten from it in local storage under `luna.room.v1`.
Reloading cancels unfinished commands. No offline time is simulated.
Use one active room tab. Multiple tabs do not share a live simulation.

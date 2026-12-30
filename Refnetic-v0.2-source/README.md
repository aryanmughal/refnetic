# Refnetic · 3D grip lab

Refnetic explores how a neural model can choose a grip force that keeps an object from slipping without exceeding its crush limit. Run a three-second experiment, inspect a single step or compare four controllers on the same object.

## Run locally

Double-click **Refnetic-3D.html** in a recent Chrome or Edge browser. Everything needed to play is in this file. No account, server, installation, network connection or cloud GPU is needed. For development use the HTML template next to the JavaScript files (`index.html` in the 3D release or `lab.html` in a combined workspace).

1. Select **Experiments → Slip recovery**. The block slides by about 34.8 mm under load and stops before the 45 mm drop threshold. Drag the model to rotate, scroll to zoom, or use the camera buttons.
2. Select **Load change** from the dropdown. Click **Run trial**. With Refnetic AI the block stays still and the per-jaw force goes from 5.75 N to 8.75 N and back to 5.75 N. Pause or drag across the chart to inspect a step. The graph shows the complete trial, including future steps.
3. Open **Compare** and select **Fixed**. It drops the default block after 0.36 seconds. Try **Fragile block** with Fixed for a first-step crush, or **Impossible grip** with Refnetic for a drop.
4. Open **Compare → Export CSV** for full histories from every controller. The forecast is total slip predicted 120 ms from the start of each step if grip and load stay constant.

## How it works

The model learned signed acceleration from 60,000 synthetic examples generated in Python. A 4 → 32 → 32 → 1 neural network receives mass, friction, force per jaw and external pull. Its 1,249 parameters are exported as JavaScript arrays. The browser normalizes the inputs and runs the dense layers directly.

Every 20 ms of virtual time the controller searches safe forces in 0.25 N increments. A separate equation advances velocity and slip. Identical decisions at rest are cached. The browser computes the entire trial on each settings change. Playback shows the resulting frames at the selected speed.

The renderer projects triangle meshes through a movable camera. It software-rasterizes the static arm and caches the color and depth buffers. The payload is redrawn as it slips. The visual scale assumes an 80 mm block. Orbiting the view does not change the physical forces.

**Scope.** The 3D view visualizes a one-axis friction experiment with known object properties. The arm is fixed. There is no multi-joint robot dynamics, deformation, physical sensor stream or learned visual perception. Dropped and crushed trials stop at the first threshold crossing. The arrows represent the applied forces.

## Reproduce the project

A recent Node.js version (22 or later) runs the checks without npm dependencies.

```sh
node test-3d.cjs
node evaluate.cjs
node stress.cjs
```

The first command uses test doubles for the canvas and DOM. It verifies the bundle against its sources, runs the renderer and checks selected interaction and physics results. It does not check browser layout.

To retrain with Python 3.13 in a virtual environment, run the following from the project folder. Training replaces weights.js. Rebuilding updates the portable HTML.

```sh
python -m pip install -r requirements.txt
python train.py
python bundle3d.py
node test-3d.cjs
```

## Results with the included model

| Controller | Held out of 500 | Dropped | Crushed |
|---|---:|---:|---:|
| Fixed 5 N | 112 | 269 | 119 |
| Reactive | 254 | 246 | 0 |
| Refnetic AI | 274 | 226 | 0 |
| Analytic | 274 | 226 | 0 |

These are seeded simulation results. The exact physics rule ties the neural model. With a 10% overestimate of friction, clipped to the training range, Refnetic holds just 85 objects. See [the postmortem](POSTMORTEM.md) for the derivation, experimental limits and follow-up exercise.

## Study order

1. **engine.js** — derive `physics` and `advance`. Work out the minimum force by hand.
2. **train.py** — study synthetic data, standardization, the MLP and held-out error.
3. **weights.js** and **engine.js** — trace one call to `predict`, then follow `choose` and `trial`.
4. **scenes.cjs**, **evaluate.cjs** and **stress.cjs** — reproduce the benchmark and investigate failure.
5. **lab.js** and **renderer.js** — follow one frame from the simulation to the screen.

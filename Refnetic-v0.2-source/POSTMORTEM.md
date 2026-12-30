# Refnetic 0.1 | Why the gripper drops the block

**Main finding.** The neural controller matched the equation-based controller on the main benchmark. Giving both controllers an overoptimistic estimate of friction caused most of their successful grips to fail. That makes uncertainty in the inputs a stronger next experiment than adding a larger network.

## 1. Derive the simulator

Let m be mass in kilograms, F the normal force of each jaw in newtons, μ the friction coefficient and P an extra downward pull. Gravity contributes mg, with g = 9.81 m/s². Each contact can provide up to μF of upward friction. With two jaws the available friction is 2μF.

At rest the minimum force per jaw is

    F_min = (mg + P) / (2μ)

For the Load change scene, m = 0.55 kg and μ = 0.50. The required force goes from 5.3955 N to 8.3955 N when the pull adds 3 N. A fixed 5 N grip is already insufficient before the pulse. To isolate a failure caused by the pulse, set mass to 0.45 kg instead. Predict what happens before pressing Run.

The model learns a signed acceleration under limiting friction

    a = (mg + P − 2μF) / m

Negative values represent braking capacity. A stationary block cannot slide upward solely from being squeezed. The simulator enforces that with the following update every 0.02 seconds, taking downward motion as positive.

    v_next = max(0, v + 0.02 a)
    d_next = d + 0.02 v_next

This is semi-implicit Euler integration. The new velocity updates the position. A trial stops at a slip of at least 45 mm or a force above the crush limit. It otherwise lasts 150 steps. The last sample can overshoot 45 mm because the simulation checks once per step. Crush is a simple threshold, with no deformation model.

## 2. Train the predictor

Run python train.py. The generator draws 60,000 independent combinations of mass [0.15, 0.95], friction [0.2, 0.9], force [0, 12] and pull [0, 4]. The target is the signed acceleration above. These are synthetic labels from a known equation. No tactile data has been collected.

Each input is standardized as z = (x − mean) / standard deviation. The model applies two dense layers with 32 units each and ReLU, then a linear scalar output. ReLU keeps positive values and maps negative inputs to zero. The linear output can represent braking.

    parameters = (4 + 1) × 32 + (32 + 1) × 32 + (32 + 1) × 1 = 1,249

The extra one in each bracket accounts for the bias. Scikit-learn runs backpropagation and Adam to minimize squared error with regularization. It reserves 10% internally for early stopping. Input scaling uses all 60,000 generated rows, including that internal validation subset. A separate seed generates 10,000 untouched test rows.

The first run stopped after 69 epochs. Mean absolute error was 0.1151 m/s² and the 95th percentile of absolute error was 0.3116 m/s². The browser forward pass scored 0.1179 m/s² on a different 500-point sample. Training starts with random weights. The optimization algorithm is supplied by the library.

## 3. Turn predictions into actions

Every 20 ms the controller scans forces in 0.25 N increments up to the crush limit. It accepts the smallest force for which

    predicted a ≤ −0.5 − v / 0.12

Stopping from speed v in 120 ms requires an average acceleration of −v/0.12. The extra 0.5 m/s² is a hand-selected margin. When no force passes, the controller uses the allowed maximum. At rest, repeated decisions with the same load are cached.

The plotted forecast rolls forward six steps with constant force and pull. Control uses the acceleration criterion directly. This design reacts to the currently observed pull and has no advance knowledge of the next disturbance.

## 4. Compare controllers

Run node evaluate.cjs. All four methods use the same 500 continuous scenes from scenes.cjs, seed 1729. Peak pull lasts one second. The force cap is sampled from 3–12 N and rounded to quarter-newton increments.

| Controller | Held | Dropped | Crushed | Held among 270 sustainable cases |
|---|---:|---:|---:|---:|
| Fixed 5 N | 112 | 269 | 119 | 112 |
| Reactive | 254 | 246 | 0 | 254 |
| Refnetic | 274 | 226 | 0 | 270 |
| Exact equation | 274 | 226 | 0 | 270 |

Four more objects survived than could be supported indefinitely at peak load. A slow slide can remain under 45 mm until the pulse ends. A hold therefore does not imply zero slip.

Refnetic gained 20 holds, or 4 percentage points, over the reactive rule. The reactive baseline lacks mass and friction inputs and can increase force by only 1 N per step. This comparison cannot isolate the impact of learning. The equation-based policy uses the same information and search as Refnetic and ties it on total holds. No benefit over known physics has been demonstrated. Zero crushes are enforced by the software cap.

## 5. Break the assumption

Run node stress.cjs. The physical surface stays unchanged. The controller sees μ_est = clip(μ × (1 + error), 0.2, 0.9). Clipping makes the perturbation smaller at the boundaries.

| Friction estimate | Refnetic holds | Equation holds |
|---|---:|---:|
| 10% low | 274 | 274 |
| Correct | 274 | 274 |
| 10% high | 85 | 81 |

An overestimate makes contact seem stronger than it is. Ignoring the margin and force rounding, 1 / 1.1 ≈ 0.909, so the controller chooses about 9.1% too little force. Both methods share this vulnerability. Underestimating friction may require more force even when the total holds stay unchanged. A single seed cannot establish a general advantage.

## 6. First independent exercise

Before changing the network, add a conservative controller in stress.cjs that uses μ_est / 1.10, clamped to the training range. Keep the simulator's true μ hidden from that controller. Test on fresh random seeds. Report holds, average force on the same matched scenes, and worst slip. Compare with the exact equation under the same conservative correction.

For an interview, be ready to derive F_min, explain why low acceleration error can coexist with a high drop rate, and name the assumptions that fail on a real robot. The current model has no rotation, noisy contact sensing, motor delay, tactile history or real-world validation.

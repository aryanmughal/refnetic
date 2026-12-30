"""Train an action-conditioned acceleration model and export browser weights."""
import json
import sys
from pathlib import Path
import numpy as np
from sklearn.neural_network import MLPRegressor
from threadpoolctl import threadpool_limits

def samples(seed, n):
    rng = np.random.default_rng(seed)
    mass, friction, force, pull = rng.uniform(
        [.15, .2, 0, 0], [.95, .9, 12, 4], (n, 4)).T
    x = np.column_stack([mass, friction, force, pull])
    return x, 9.81 + (pull - 2 * friction * force) / mass

def train():
    x, y = samples(42, 60000)
    mean, scale = x.mean(0), x.std(0)
    net = MLPRegressor(hidden_layer_sizes=(32,32), activation="relu",
        random_state=42, batch_size=256, max_iter=100, early_stopping=True,
        learning_rate_init=.003, tol=1e-6)
    with threadpool_limits(limits=1):
        net.fit((x-mean)/scale, y)
        test, target = samples(43, 10000)
        err = abs(net.predict((test-mean)/scale)-target)
    print(f"epochs={net.n_iter_}, MAE={err.mean():.4f} m/s^2, P95={np.percentile(err,95):.4f}", file=sys.stderr)
    return dict(mean=mean.tolist(), scale=scale.tolist(),
        w=[w.tolist() for w in net.coefs_], b=[b.tolist() for b in net.intercepts_])

if __name__ == "__main__":
    js = "const model=" + json.dumps(train(), separators=(',',':')) + ";"
    if "--stdout" in sys.argv:
        print(js)
    else:
        Path(__file__).with_name("weights.js").write_text(js, encoding="utf8")

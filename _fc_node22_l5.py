import numpy as np

rng = np.random.default_rng(0)

# A tiny 2-D dataset: two Gaussian blobs. The SAME X goes to four learners;
# what differs is the SIGNAL each is allowed to use.
#   supervised:      (x, label)             -> learns the boundary
#   unsupervised:    (x) only               -> finds the blobs, no labels
#   self-supervised: (x) predicting (x)     -> predicts part of input from the rest
#   reinforcement:   (action, reward) only  -> no labels, only a scalar
N = 200
Xa = rng.normal([-2.0, -2.0], 1.0, size=(N // 2, 2))
Xb = rng.normal([ 2.0,  2.0], 1.0, size=(N // 2, 2))
X = np.vstack([Xa, Xb])                            # (200, 2) -- the raw inputs
y = np.array([0] * (N // 2) + [1] * (N // 2))      # (200,)   -- labels: ONLY supervised sees these
perm = rng.permutation(N)
X, y = X[perm], y[perm]


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


# 1. SUPERVISED -- signal = an external label per example.
#    Logistic regression; the gradient of cross-entropy needs y.
def supervised(X, y, steps=300, lr=0.1):
    w = np.zeros(X.shape[1]); b = 0.0
    for _ in range(steps):
        p = sigmoid(X @ w + b)                     # predicted P(label = 1)
        err = p - y                               # uses the LABEL
        w -= lr * (X.T @ err) / len(y)
        b -= lr * err.mean()
    return ((sigmoid(X @ w + b) > 0.5).astype(int) == y).mean()


# 2. UNSUPERVISED -- signal = structure in X alone, NO labels.
#    k-means (k=2). y is touched ONLY to score purity afterward.
def unsupervised(X, y, k=2, steps=20):
    centroids = X[rng.choice(len(X), k, replace=False)]
    for _ in range(steps):
        d = np.linalg.norm(X[:, None, :] - centroids[None, :, :], axis=2)  # (N, k)
        assign = d.argmin(axis=1)                  # nearest centroid -- no labels used
        for j in range(k):
            if (assign == j).any():
                centroids[j] = X[assign == j].mean(axis=0)
    purity = sum(np.bincount(y[assign == j], minlength=2).max()
                 for j in range(k)) / len(X)       # y for SCORING ONLY
    return purity


# 3. SELF-SUPERVISED -- signal = the input predicting PART OF ITSELF.
#    Hide coordinate 1, predict it from coordinate 0 by least squares.
#    The target is manufactured from the data -- the same trick as
#    next-token prediction (node 4.9): the label is just the next slice.
def self_supervised(X):
    x0 = X[:, 0:1]                                 # visible part (input)
    x1 = X[:, 1]                                   # hidden part (its own label)
    A = np.hstack([x0, np.ones_like(x0)])          # fit a line x1 ~ a*x0 + b
    coef, *_ = np.linalg.lstsq(A, x1, rcond=None)
    pred = A @ coef
    r2 = 1 - ((x1 - pred) ** 2).sum() / ((x1 - x1.mean()) ** 2).sum()
    return r2                                      # how well one half predicts the other


# 4. REINFORCEMENT -- signal = a scalar reward, no correct answer given.
#    2-armed bandit: arm 0 pays ~N(1,1), arm 1 pays ~N(2,1). The agent is
#    NEVER told which is best; it infers from reward. epsilon-greedy.
def reinforcement(steps=2000, eps=0.1):
    true_means = np.array([1.0, 2.0])              # unknown to the agent
    Q = np.zeros(2); counts = np.zeros(2)          # value estimates, pull counts
    for _ in range(steps):
        a = rng.integers(2) if rng.random() < eps else int(Q.argmax())  # explore/exploit
        r = rng.normal(true_means[a], 1.0)         # the ONLY signal: a scalar reward
        counts[a] += 1
        Q[a] += (r - Q[a]) / counts[a]             # running-mean value update
    return int(Q.argmax()), Q


if __name__ == "__main__":
    print("1. SUPERVISED      label per example   -> accuracy:", round(supervised(X, y), 3))
    print("2. UNSUPERVISED    no labels, structure -> cluster purity:", round(unsupervised(X, y), 3))
    print("3. SELF-SUPERVISED predict x1 from x0   -> R^2:", round(self_supervised(X), 3))
    best, Q = reinforcement()
    print(f"4. REINFORCEMENT   scalar reward only   -> learned best arm: {best} "
          f"(Q={Q.round(2)}, true means [1, 2])")
    print()
    print("Same X, four signals: a label, raw structure, the input itself, a reward.")

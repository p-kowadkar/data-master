type CheckStatus = 'pass' | 'mismatch' | 'syntax-error' | 'evaluation-error';

export type ShapeCheck = { tokens: number; width: number; ok: boolean };
export type TrialResult =
  | { outcome: CheckStatus; cases: ShapeCheck[]; detail?: string }
  | { outcome: 'runtime-error'; cases: []; detail: string };

export type TrialMessage = { stage: 'checking' } | { result: TrialResult };
export type TrialVariant = 'lighthouse' | 'return';

export function checkAttention(
  worker: Worker,
  expression: string,
  variant: TrialVariant,
  signal: AbortSignal,
  onChecking: () => void,
): Promise<TrialResult | null> {
  return new Promise((resolve) => {
    let timeout = window.setTimeout(() => fail('Python took too long to load. Try the check again.'), 75000);

    function finish(result: TrialResult | null) {
      window.clearTimeout(timeout);
      worker.removeEventListener('message', receive);
      worker.removeEventListener('error', workerError);
      signal.removeEventListener('abort', abort);
      resolve(result);
    }

    function fail(detail: string) {
      finish({ outcome: 'runtime-error', cases: [], detail });
    }

    function receive(event: MessageEvent<TrialMessage>) {
      if ('stage' in event.data) {
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => fail('The check ran out of time. Try a shorter expression.'), 10000);
        onChecking();
      } else {
        finish(event.data.result);
      }
    }

    const workerError = (event: ErrorEvent) => {
      event.preventDefault();
      fail('The Python worker could not start. Try the check again.');
    };
    const abort = () => finish(null);

    worker.addEventListener('message', receive);
    worker.addEventListener('error', workerError);
    signal.addEventListener('abort', abort, { once: true });
    worker.postMessage({ expression, variant });
  });
}

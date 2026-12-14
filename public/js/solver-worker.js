// The hint's solver, in its own worker so the page never waits for it.
// It answers { id, status, first, steps }: first is the first move of the winning line (a slot
// number or "s") when status is "won", otherwise null.
import { solve } from "./solver.js";

self.addEventListener("message", (event) => {
  const { id, position } = event.data ?? {};
  let result;
  try {
    result = solve(position);
  } catch {
    result = { status: "unknown", line: null, steps: 0 };
  }
  const first = result.status === "won" && result.line.length > 0 ? result.line[0] : null;
  self.postMessage({ id, status: result.status, first, steps: result.steps });
});

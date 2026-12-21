# Category 03 — `containerPool.js` & `queueManager.js` (Code-by-Code)

File: `backend/src/execution/containerPool.js` (276 lines) — **`[CRITICAL]`**

---

## 1. Security-Hardened Container Launch Flags (Lines 55–75)

```js
function containerArgs(name, language, image) {
  return [
    'run', '-d',
    '--name', name,
    '--label', POOL_LABEL,
    '--label', `codeassess.language=${language}`,
    '--network', 'none',
    '--memory', exec.containerMemory,
    '--memory-swap', exec.containerMemory, // no swap
    '--cpus', String(exec.containerCpus),
    '--pids-limit', String(exec.pidsLimit),
    '--read-only',
    '--tmpfs', '/tmp:rw,exec,nosuid,size=64m',
    '--tmpfs', '/sandbox:rw,exec,nosuid,size=256m,uid=10001,gid=10001,mode=0700',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--user', '10001:10001',
    image,
    'sleep', 'infinity',
  ];
}
```

### Every Flag Explained ("What if not there?")
| Flag | What It Does | What If Removed? |
|---|---|---|
| `-d` | Runs detached in background | `docker run` blocks Node.js forever! |
| `--label codeassess.pool=1` | Tags container for easy inspection | Harder to identify pool containers with `docker ps` |
| **`--network none`** | **Completely disconnects internet & LAN** | **CRITICAL SECURITY HOLE:** Student code can attack MongoDB, APIs, or external sites! |
| `--memory` & `--memory-swap` | Hard RAM cap with swap disabled | Memory-bomb code can freeze the whole host server |
| `--cpus` | CPU throttle | Infinite loops starve the backend API |
| `--pids-limit` | Limits number of spawned processes/threads | **Fork bombs** crash the container host |
| `--read-only` | Root filesystem is read-only | Student could overwrite system binaries |
| `--tmpfs /sandbox:...` | RAM-backed workspace with `exec`, `nosuid`, owned by `10001` | Compiled C/C++ binaries wouldn't be able to execute or write files |
| `--cap-drop ALL` | Strips all Linux root capabilities | Weaker sandbox isolation |
| `--security-opt no-new-privileges` | Blocks `setuid` privilege escalation | Weaker sandbox isolation |
| `--user 10001:10001` | Matches Dockerfile `sandbox` user | Runs as `root` |

---

## 2. Spawning `docker` CLI Safely (Lines 33–53)

```js
export function runDocker(args, { timeoutMs = 60000, input } = {}) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    const child = spawn('docker', args, { windowsHide: true });
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => (stdout += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (stderr += d));
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    child.stdin.on('error', () => {});
    if (input) child.stdin.write(input);
    child.stdin.end();
  });
}
```
- Uses **`spawn`** (not `exec`) so arguments are passed as an array — **zero shell-injection risk**!
- `windowsHide: true` stops black cmd windows flashing on Windows dev machines.
- `child.stdin.on('error', () => {})` prevents Node.js crashing with `EPIPE` if the process exits before reading all input.

---

## 3. Load Balancer & FIFO Drain Loop (Lines 133–172)

```js
function pickContainer(language) {
  let best = null;
  for (const c of containers.values()) {
    if (c.language !== language || !c.healthy || c.active >= exec.jobsPerContainer) continue;
    if (!best || c.active < best.active) best = c;
  }
  return best;
}

function drain(language) {
  const queue = queues[language];
  while (queue.length > 0) {
    const peekJob = queue[0];
    if (!peekJob.run && !handler) break;

    const container = pickContainer(language);
    if (!container) break; // all containers for this language are at capacity

    const job = queue.shift();
    container.active += 1;
    job.container = container.name;

    const runner = job.run ? job.run(job) : handler(job);

    Promise.resolve()
      .then(() => runner)
      .then((res) => { if (job.resolve) job.resolve(res); })
      .catch((err) => { if (job.reject) job.reject(err); })
      .finally(() => {
        container.active -= 1;
        drain(language);
      });
  }
}
```
- **Least-connections balancing:** Picks the healthy container with the **lowest `active` count** under `jobsPerContainer`.
- **Two job modes:**
  - `job.run` exists → custom **`Run Code`** request (resolves HTTP promise directly).
  - `job.run` is absent → graded **`Submit Exam`** job (calls `handler`, which is `processSubmissionJob` in `evaluationWorker.js`).
- **`.finally()` recursion:** The instant one job finishes, `active` drops by 1 and `drain(language)` immediately pulls the next waiting job from the FIFO queue.

---

## 4. `runCustomCodeInPool(data)` High-Load & Timeout Protection (Lines 191–265)

- **Queue cap (Line 195):** Rejects with HTTP `503` if `queues[language].length > MAX_EXECUTION_QUEUE_SIZE` (default `1500`).
- **No healthy container guard (Line 207):** Returns `{ status: 'SYSTEM_ERROR', stderr: 'Execution sandbox container for X is not currently running.' }` instead of hanging forever.
- **35-second timeout (Lines 221–233):** Splices the timed-out job out of the queue and resolves `TIME_LIMIT_EXCEEDED`.

---

## 5. `backend/src/queues/queueManager.js` (3 lines) — `[SUPPORTING]`

```js
export { addSubmissionJob, registerWorkerHandler, getQueueStats, runCustomCodeInPool } from '../execution/containerPool.js';
```
- Pure backward-compatibility re-export so older imports continue working.

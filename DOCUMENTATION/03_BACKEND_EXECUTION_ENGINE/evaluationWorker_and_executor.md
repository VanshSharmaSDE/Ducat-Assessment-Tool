# Category 03 — `DockerExecutionService.js` & `evaluationWorker.js` (Code-by-Code)

---

## 1. `backend/src/execution/DockerExecutionService.js` (451 lines) — `[CRITICAL]`

### A. Java Main Class Detection (Lines 31–37)
```js
detectClassName(sourceCode) {
  const name =
    sourceCode.match(/public\s+(?:final\s+)?class\s+([A-Za-z_$][\w$]*)/)?.[1] ||
    sourceCode.match(/class\s+([A-Za-z_$][\w$]*)/)?.[1] ||
    'Main';
  return CLASS_NAME_RE.test(name) ? name : 'Main';
}
```
- Java requires `public class Solution` to live in `Solution.java`. This regex extracts the class name and validates it against `CLASS_NAME_RE` (`^[A-Za-z_$][A-Za-z0-9_$]*$`) to prevent path injection.

### B. Per-Language Compile & Run Plans (`#plan`, Lines 40–92)
```js
const t = ['timeout', '-s', 'KILL', String(timeLimitSec)];
if (language === 'java') {
  const cls = this.detectClassName(sourceCode);
  return {
    file: `${cls}.java`,
    compile: ['javac', '-J-XX:+UseSerialGC', '-J-XX:-UsePerfData', '-d', dir, `${dir}/${cls}.java`],
    run: [...t, 'java', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-XX:-UsePerfData',
      `-Xmx${memoryMb}m`, '-Xss64m', '-cp', dir, cls],
  };
}
if (language === 'python') {
  return {
    file: 'solution.py',
    compile: ['python3', '-c', `import ast,sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1])`, `${dir}/solution.py`],
    run: ['sh', '-c', `ulimit -v ${memoryMb * 1024 + 65536}; exec "$@"`, 'sh', ...t, 'python3', '-u', `${dir}/solution.py`],
  };
}
if (language === 'javascript') {
  return {
    file: 'solution.js',
    compile: ['node', '--check', `${dir}/solution.js`],
    run: [...t, 'node', `--max-old-space-size=${memoryMb}`, `${dir}/solution.js`],
  };
}
if (language === 'c') {
  return {
    file: 'solution.c',
    compile: ['gcc', '-O2', '-o', `${dir}/solution`, `${dir}/solution.c`, '-lm'],
    run: [...t, `${dir}/solution`],
  };
}
if (language === 'cpp') {
  return {
    file: 'solution.cpp',
    compile: ['g++', '-O2', '-std=c++17', '-o', `${dir}/solution`, `${dir}/solution.cpp`],
    run: [...t, `${dir}/solution`],
  };
}
if (language === 'sql') {
  return {
    file: 'solution.sql',
    compile: null,
    run: [...t, 'sh', '-c', `(cat; echo ''; cat '${dir}/solution.sql') | sqlite3 :memory:`],
  };
}
```
- **Java JVM tuning:** `-XX:+UseSerialGC` (low RAM overhead), `-XX:TieredStopAtLevel=1` (faster startup for short programs!), `-Xmx${memoryMb}m` (heap limit), `-Xss64m` (large recursion stack).
- **Python syntax check:** Uses `ast.parse(...)` before running so syntax errors report cleanly as `COMPILE_ERROR` instead of `RUNTIME_ERROR`.
- **SQL piping trick:** `(cat; echo ''; cat solution.sql) | sqlite3 :memory:` feeds the test case's `CREATE TABLE` / `INSERT` SQL from `stdin`, appends a newline, then appends the student's `SELECT` query into a fresh in-memory SQLite DB!

### C. Verdict Classification Logic (Lines 160–179)
```js
if (run.daemonError) {
  status = 'SYSTEM_ERROR';
} else if (run.outputExceeded) {
  status = 'RUNTIME_ERROR';
  errorMessage = `Output exceeded ${this.maxOutputBytes} bytes`;
} else if (OOM_RE.test(run.stderr)) {
  status = 'MEMORY_LIMIT_EXCEEDED';
} else if (run.timedOut || run.code === 137 || run.code === 124) {
  status = run.elapsedSec < timeLimitSec * 0.9 ? 'MEMORY_LIMIT_EXCEEDED' : 'TIME_LIMIT_EXCEEDED';
} else if (run.code !== 0) {
  status = 'RUNTIME_ERROR';
} else {
  status = compareOutput(run.stdout, tc.expectedOutput || '', comparisonMode) ? 'PASSED' : 'WRONG_ANSWER';
}
```
- **Clever heuristic on Line 172:** Exit code `137` means `SIGKILL` (sent by either `timeout` OR Linux OOM killer). If the process died *before 90% of `timeLimitSec`*, it wasn't a timeout — it was killed for **exceeding memory** (`MEMORY_LIMIT_EXCEEDED`)!

### D. Guaranteed Cleanup (`finally` block, Lines 217–219)
```js
} finally {
  this.#spawn(['exec', container, 'sh', '-c', `pkill -9 -f '${dir}' ; rm -rf '${dir}'`]).on('error', () => {});
}
```
- Kills any leftover background processes matching `/sandbox/<uuid>` and deletes the temporary folder from RAM.

### E. Why `#exec` Kills Processes Twice (Lines 380–384)
```js
const kill = () => {
  child.kill('SIGKILL');
  // Killing the docker CLI does not kill the process inside the container
  if (dir) this.#spawn(['exec', container, 'pkill', '-9', '-f', dir]).on('error', () => {});
};
```
- **Classic Docker gotcha:** `child.kill('SIGKILL')` only kills the `docker exec` client on the host machine — the student's infinite loop keeps running *inside* the container unless you also run `pkill` inside!

---

## 2. `backend/src/workers/evaluationWorker.js` (262 lines) — `[CRITICAL]`

### A. Scaled Scoring Formula (Lines 74–97)
```js
if (totalTests === 0) {
  const unattempted = isUnattemptedCode(sourceCode, language, question.starterCode);
  if (unattempted) {
    earnedScore = 0;
    finalStatus = 'NOT_ATTEMPTED';
  } else {
    earnedScore = evalResult.overallStatus === 'PASSED' ? assignedMarks : 0;
    finalStatus = evalResult.overallStatus === 'PASSED' ? 'PASSED' : 'WRONG_ANSWER';
  }
} else if (passedTests === totalTests) {
  earnedScore = assignedMarks;
  finalStatus = 'PASSED';
} else if (passedTests === 0) {
  earnedScore = 0;
  finalStatus = evalResult.overallStatus || 'WRONG_ANSWER';
} else {
  const totalTcMarks = (testCases || []).reduce((sum, tc) => sum + (Number(tc.marks) || 0), 0);
  let ratio = passedTests / totalTests;
  if (totalTcMarks > 0 && typeof evalResult.score === 'number') {
    ratio = Math.min(1, Math.max(0, evalResult.score / totalTcMarks));
  }
  earnedScore = Number((ratio * assignedMarks).toFixed(2));
  finalStatus = 'PARTIAL';
}
```
- **Why this matters:** A Question might default to `20` marks in the Question Bank, but an Exam can override it to `50` marks! This formula scales the student's passed test-case ratio to the **exam-specific `assignedMarks`**.

### B. Safe Attempt Finalization (Lines 187–225)
```js
const submissions = await Submission.find({ attemptId });
const pendingCount = submissions.filter((s) => s.status === 'PENDING' || s.status === 'QUEUED' || s.status === 'RUNNING').length;
if (pendingCount > 0) return;

// Round to 2 decimal places to prevent float precision bugs (e.g. 9.999999999999 < 10)
totalScore = Math.round(totalScore * 100) / 100;

const isTerminated = attempt.status === 'TERMINATED' || attempt.resultStatus === 'TERMINATED';
attempt.totalScore = totalScore;
attempt.maxScore = maxScore;
attempt.percentage = percentage;
if (!isTerminated) {
  attempt.resultStatus = resultStatus;
  attempt.status = 'EVALUATED';
}
```
- **Float precision fix:** Prevents `3.33 + 3.33 + 3.33 = 9.99 < 10` style bugs.
- **Anti-cheating safeguard:** If the attempt was already `TERMINATED`, late Docker results **never overwrite** `TERMINATED` back to `PASS`/`EVALUATED`.

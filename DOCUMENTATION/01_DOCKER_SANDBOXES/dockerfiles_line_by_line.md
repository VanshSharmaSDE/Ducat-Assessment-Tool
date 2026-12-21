# Category 01 — Docker Sandboxes (All 6 Dockerfiles, Line by Line)

Every file in `docker/` builds a dedicated, isolated Linux container image used ONLY to compile and execute untrusted student code.

> **Why 6 separate images instead of 1 giant image?**
> - **Smaller & faster:** A Python container doesn't carry a 400 MB Java JDK or GCC toolchain.
> - **Security blast-radius:** If someone finds a bug in Node.js, they don't get access to `gcc` or `sqlite3`.
> - **Independent scaling:** If 80% of students submit Java, you can set `JAVA_CONTAINERS=4` in `backend/.env` while keeping `PYTHON_CONTAINERS=1`.

---

## 1. `docker/java/Dockerfile` `[CRITICAL for Java]`

```dockerfile
FROM eclipse-temurin:17-jdk-jammy

RUN apt-get update && apt-get install -y --no-install-recommends procps coreutils \
    && rm -rf /var/lib/apt/lists/* /tmp/*

# Unprivileged user that runs all untrusted code
RUN groupadd -g 10001 sandbox \
    && useradd -u 10001 -g sandbox -M -s /usr/sbin/nologin sandbox \
    && mkdir -p /sandbox && chown sandbox:sandbox /sandbox

WORKDIR /sandbox
USER sandbox

# Keep the container alive; submissions are run with `docker exec`
CMD ["sleep", "infinity"]
```

### Line-by-Line Explanation
- **`FROM eclipse-temurin:17-jdk-jammy`**: Uses official Eclipse Temurin OpenJDK 17 (includes `javac` compiler and `java` runtime) on Ubuntu Jammy.
  - *What if not there?* Container won't build or won't have `javac`/`java`.
- **`apt-get install -y --no-install-recommends procps coreutils`**:
  - `procps` installs **`pkill`** (used by `DockerExecutionService.js` to kill timed-out/infinite-loop student processes inside the container).
  - `coreutils` installs **`timeout`** (used as `timeout -s KILL <seconds>`).
  - `rm -rf /var/lib/apt/lists/* /tmp/*` shrinks the image size by deleting apt cache.
  - *What if not there?* Infinite loops cannot be killed cleanly inside the container!
- **`groupadd -g 10001 sandbox && useradd -u 10001 -g sandbox -M -s /usr/sbin/nologin sandbox`**:
  - Creates non-root user/group with fixed numeric ID **`10001`** (matches `--user 10001:10001` and `uid=10001,gid=10001` in `containerPool.js`).
  - `-M` skips creating `/home/sandbox`.
  - `-s /usr/sbin/nologin` prevents interactive login shell.
  - *What if not there?* Student code would run as `root` inside the container (security risk) or fail to write to the `uid=10001` tmpfs `/sandbox`.
- **`WORKDIR /sandbox` & `USER sandbox`**: Sets default directory and drops root privileges permanently.
- **`CMD ["sleep", "infinity"]`**: Keeps the container alive ("warm") forever. Submissions execute via `docker exec` in milliseconds instead of cold-starting a new container every time.
  - *What if not there?* The container exits immediately after starting, and `containerPool.js` marks it unhealthy.

---

## 2. `docker/python/Dockerfile` `[CRITICAL for Python]`

```dockerfile
FROM python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/* /tmp/*

RUN groupadd -g 10001 sandbox \
    && useradd -u 10001 -g sandbox -M -s /usr/sbin/nologin sandbox \
    && mkdir -p /sandbox && chown sandbox:sandbox /sandbox

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /sandbox
USER sandbox

CMD ["sleep", "infinity"]
```

### Key Difference vs Java
- **`ENV PYTHONDONTWRITEBYTECODE=1`**: Stops Python from creating `__pycache__/*.pyc` files inside the RAM-backed `/sandbox` tmpfs.
- **`ENV PYTHONUNBUFFERED=1`**: Forces `stdout`/`stderr` to flush immediately (no buffering delays or lost output when a program crashes or hits timeout).
  - *What if not there?* Partial output from crashing/timed-out Python programs may never appear in `stdout`.

---

## 3. `docker/javascript/Dockerfile` `[CRITICAL for JavaScript]`

```dockerfile
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/* /tmp/*

# The base image ships a "node" user with uid 1000; add the shared sandbox uid
RUN groupadd -g 10001 sandbox \
    && useradd -u 10001 -g sandbox -M -s /usr/sbin/nologin sandbox \
    && mkdir -p /sandbox && chown sandbox:sandbox /sandbox

WORKDIR /sandbox
USER sandbox

CMD ["sleep", "infinity"]
```

### Key Note
- Uses `node:20-slim`. Because the base image already defines user `node` (UID `1000`), creating our shared **`10001`** `sandbox` user avoids UID conflicts and keeps all 6 containers identical for `containerPool.js`.

---

## 4. `docker/c/Dockerfile` & `docker/cpp/Dockerfile` `[CRITICAL for C / C++]`

Both share the exact same base image (`gcc:13-bookworm`, which includes both `gcc` and `g++`):

```dockerfile
FROM gcc:13-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/* /tmp/*

RUN groupadd -g 10001 sandbox \
    && useradd -u 10001 -g sandbox -M -s /usr/sbin/nologin sandbox \
    && mkdir -p /sandbox && chown sandbox:sandbox /sandbox

WORKDIR /sandbox
USER sandbox

CMD ["sleep", "infinity"]
```

- In `DockerExecutionService.js`:
  - C compiles with `gcc -O2 -o solution solution.c -lm` (`-lm` links the math library `math.h`!).
  - C++ compiles with `g++ -O2 -std=c++17 -o solution solution.cpp`.

---

## 5. `docker/sql/Dockerfile` `[CRITICAL for SQL]`

```dockerfile
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends sqlite3 procps \
    && rm -rf /var/lib/apt/lists/* /tmp/*

RUN groupadd -g 10001 sandbox \
    && useradd -u 10001 -g sandbox -M -s /usr/sbin/nologin sandbox \
    && mkdir -p /sandbox && chown sandbox:sandbox /sandbox

WORKDIR /sandbox
USER sandbox

CMD ["sleep", "infinity"]
```

- Installs **`sqlite3`** on minimal Debian.
- At runtime, `DockerExecutionService.js` pipes `(test case setup SQL from stdin) + student query` into `sqlite3 :memory:` so **every test case gets a brand-new, clean in-memory database**!

---

## Quick Build Commands (Run from Project Root)
```bash
docker build -t codeassess-java docker/java
docker build -t codeassess-python docker/python
docker build -t codeassess-js docker/javascript
docker build -t codeassess-c docker/c
docker build -t codeassess-cpp docker/cpp
docker build -t codeassess-sql docker/sql
```

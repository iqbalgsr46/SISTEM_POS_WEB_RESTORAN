const { spawn } = require("node:child_process");
const path = require("node:path");

const nextBin = require.resolve("next/dist/bin/next");
const projectRoot = path.resolve(__dirname, "..");

let shuttingDown = false;
let child = null;
const recentExits = [];

function startDevServer() {
  if (shuttingDown) return;

  const existingNodeOptions = process.env.NODE_OPTIONS || "";
  const nodeOptions = existingNodeOptions.includes("--max-old-space-size")
    ? existingNodeOptions
    : `${existingNodeOptions} --max-old-space-size=4096`.trim();

  child = spawn(process.execPath, [nextBin, "dev", "-p", "3000"], {
    cwd: projectRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_OPTIONS: nodeOptions,
    },
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown || signal === "SIGINT" || signal === "SIGTERM") {
      process.exit(code ?? 0);
      return;
    }

    const now = Date.now();
    recentExits.push(now);
    while (recentExits.length > 0 && now - recentExits[0] > 15000) {
      recentExits.shift();
    }

    if (recentExits.length >= 5) {
      console.error(
        "\n[dev-server] Next.js dev server berhenti berulang kali dalam 15 detik. Cek apakah port 3000 sudah dipakai proses lain."
      );
      process.exit(code || 1);
      return;
    }

    console.warn(
      `\n[dev-server] Next.js dev server berhenti (code=${code}, signal=${signal || "none"}). Menyalakan ulang di port 3000...`
    );
    setTimeout(startDevServer, 1500);
  });
}

function shutdown(signal) {
  shuttingDown = true;
  if (child && !child.killed) {
    child.kill(signal);
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startDevServer();

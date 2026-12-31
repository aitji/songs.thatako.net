import { spawn, spawnSync } from "node:child_process"
import { existsSync, writeFileSync } from "node:fs"
import { randomUUID } from "node:crypto"

const lan = process.argv.includes("--lan")
const run = (cmd, opts = {}) => spawn(cmd, { stdio: "inherit", shell: true, ...opts })

if (!existsSync("worker/node_modules")) {
    console.log("installing worker deps...")
    spawnSync("npm install", { cwd: "worker", stdio: "inherit", shell: true })
}

if (!existsSync("worker/.dev.vars")) {
    const vars = ["DEV=1", "ADMIN_PASSWORD=" + randomUUID(), "SESSION_SECRET=" + randomUUID()]
    writeFileSync("worker/.dev.vars", vars.join("\n") + "\n", { flag: "wx", mode: 0o600 })
    console.log("created worker/.dev.vars with a local admin password")
}

if (!existsSync("worker/.wrangler/state")) {
    console.log("creating local db...")
    spawnSync("npm run db:local", { cwd: "worker", stdio: "inherit", shell: true })
}

const procs = [
    run(lan ? "npm run dev:lan" : "npm run dev", { cwd: "worker" }),
    run("node scripts/serve.mjs", { env: { ...process.env, HOST: lan ? "0.0.0.0" : "localhost" } }),
]
const stop = () => { procs.forEach((p) => p.kill()); process.exit(0) }
process.on("SIGINT", stop)
process.on("SIGTERM", stop)
procs.forEach((p) => p.on("exit", (code) => { if (code) stop() }))

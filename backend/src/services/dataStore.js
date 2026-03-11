import fs from "node:fs/promises";
import path from "node:path";

const dataDir = path.resolve(process.cwd(), "data");

async function ensureDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

async function readJson(file, fallback) {
  await ensureDir();
  try {
    const raw = await fs.readFile(path.join(dataDir, file), "utf8");
    return JSON.parse(raw);
  } catch (e) {
    if (e?.code === "ENOENT") return fallback;
    throw e;
  }
}

async function writeJson(file, value) {
  await ensureDir();
  const tmp = path.join(dataDir, `${file}.tmp`);
  const finalPath = path.join(dataDir, file);
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(tmp, finalPath);
}

export const store = {
  async getTickets() {
    return readJson("tickets.json", []);
  },
  async saveTickets(tickets) {
    return writeJson("tickets.json", tickets);
  },
  async getEmployees() {
    return readJson("employees.json", []);
  },
  async saveEmployees(employees) {
    return writeJson("employees.json", employees);
  },
  async getLogs() {
    return readJson("systemLogs.json", []);
  },
  async appendLog(entry) {
    const logs = await readJson("systemLogs.json", []);
    logs.unshift(entry);
    await writeJson("systemLogs.json", logs.slice(0, 5000));
  },
};


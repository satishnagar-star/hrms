import Joi from "joi";
import { gasApi } from "../services/gasApiService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { store } from "../services/dataStore.js";

const monthSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}$/)
  .required();

function currentMonth() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${d.getFullYear()}-${m}`;
}

function pLimit(concurrency) {
  const queue = [];
  let active = 0;
  const next = () => {
    if (active >= concurrency) return;
    const item = queue.shift();
    if (!item) return;
    active++;
    item()
      .catch(() => {})
      .finally(() => {
        active--;
        next();
      });
  };
  return (fn) =>
    new Promise((resolve, reject) => {
      queue.push(() => Promise.resolve().then(fn).then(resolve, reject));
      next();
    });
}

export const attendanceController = {
  getByEmployee: asyncHandler(async (req, res) => {
    const employeeCode = req.params.employeeCode;
    const month = req.query.month ?? currentMonth();
    const { error } = monthSchema.validate(month);
    if (error) return res.status(400).json({ success: false, message: "Invalid month. Use YYYY-MM." });

    const requester = req.user;
    if (requester.role === "User" && requester.code !== employeeCode) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const gas = await gasApi.attendance({ code: employeeCode, month });

    if (requester.role === "Admin") {
      const dept = gas?.employee?.department;
      if (dept && dept !== requester.department) {
        return res.status(403).json({ success: false, message: "Forbidden" });
      }
    }

    // CRITICAL: do not alter GAS response structure
    return res.json(gas);
  }),

  getAll: asyncHandler(async (req, res) => {
    const month = req.query.month ?? currentMonth();
    const { error } = monthSchema.validate(month);
    if (error) return res.status(400).json({ success: false, message: "Invalid month. Use YYYY-MM." });

    const requester = req.user;
    if (requester.role !== "SuperAdmin") {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const employees = await store.getEmployees();
    const limit = pLimit(5);
    const results = await Promise.all(
      employees.map((e) =>
        limit(async () => ({
          code: e.code,
          month,
          data: await gasApi.attendance({ code: e.code, month }),
        }))
      )
    );

    return res.json({ success: true, month, count: results.length, results });
  }),

  getDepartment: asyncHandler(async (req, res) => {
    const dept = req.params.dept;
    const month = req.query.month ?? currentMonth();
    const { error } = monthSchema.validate(month);
    if (error) return res.status(400).json({ success: false, message: "Invalid month. Use YYYY-MM." });

    const requester = req.user;
    if (requester.role === "User") return res.status(403).json({ success: false, message: "Forbidden" });
    if (requester.role === "Admin" && requester.department !== dept) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const employees = (await store.getEmployees()).filter((e) => e.department === dept);
    const limit = pLimit(5);
    const results = await Promise.all(
      employees.map((e) =>
        limit(async () => ({
          code: e.code,
          month,
          data: await gasApi.attendance({ code: e.code, month }),
        }))
      )
    );

    return res.json({ success: true, department: dept, month, count: results.length, results });
  }),
};


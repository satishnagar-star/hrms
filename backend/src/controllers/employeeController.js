import Joi from "joi";
import { asyncHandler } from "../utils/asyncHandler.js";
import { store } from "../services/dataStore.js";

const createSchema = Joi.object({
  code: Joi.string().trim().min(2).max(32).required(),
  name: Joi.string().trim().min(2).max(100).required(),
  department: Joi.string().trim().min(2).max(100).required(),
  role: Joi.string().valid("User", "Admin", "SuperAdmin").required(),
});

export const employeeController = {
  create: asyncHandler(async (req, res) => {
    const { value, error } = createSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) return res.status(400).json({ success: false, message: "Invalid input", details: error.details });

    const employees = await store.getEmployees();
    if (employees.some((e) => e.code === value.code)) {
      return res.status(409).json({ success: false, message: "Employee already exists" });
    }
    employees.push(value);
    await store.saveEmployees(employees);

    await store.appendLog({
      type: "employee.create",
      at: new Date().toISOString(),
      code: value.code,
      by: req.user.code,
    });

    return res.json({ success: true, employee: value });
  }),

  remove: asyncHandler(async (req, res) => {
    const code = req.params.code;
    const employees = await store.getEmployees();
    const next = employees.filter((e) => e.code !== code);
    if (next.length === employees.length) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }
    await store.saveEmployees(next);

    await store.appendLog({
      type: "employee.delete",
      at: new Date().toISOString(),
      code,
      by: req.user.code,
    });

    return res.json({ success: true });
  }),

  all: asyncHandler(async (req, res) => {
    const employees = await store.getEmployees();
    return res.json({ success: true, employees });
  }),

  department: asyncHandler(async (req, res) => {
    const employees = await store.getEmployees();
    const list = employees.filter((e) => e.department === req.user.department);
    return res.json({ success: true, employees: list });
  }),
};


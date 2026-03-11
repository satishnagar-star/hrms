import Joi from "joi";
import { v4 as uuidv4 } from "uuid";
import { asyncHandler } from "../utils/asyncHandler.js";
import { store } from "../services/dataStore.js";
import { gasApi } from "../services/gasApiService.js";

const createSchema = Joi.object({
  date: Joi.string().trim().min(3).max(32).required(),
  message: Joi.string().trim().min(3).max(1000).required(),
});

const replySchema = Joi.object({
  ticketId: Joi.string().trim().required(),
  reply: Joi.string().trim().min(1).max(1000).required(),
  status: Joi.string().valid("Open", "Resolved").default("Resolved"),
});

export const commentsController = {
  create: asyncHandler(async (req, res) => {
    const { value, error } = createSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) return res.status(400).json({ success: false, message: "Invalid input", details: error.details });

    // First, ask GAS to persist into the User_Comments sheet.
    const gas = await gasApi.createTicket({
      code: req.user.code,
      name: req.user.name,
      department: req.user.department,
      comment: value.message,
    });

    if (!gas?.success) {
      return res
        .status(502)
        .json({ success: false, message: gas?.message || "Failed to create ticket. Please try again." });
    }

    const now = new Date().toISOString();
    const gasId = gas.ticketId || gas.TicketID;

    const tickets = await store.getTickets();
    const ticket = {
      ticketId: gasId || `TCK-${uuidv4().slice(0, 8).toUpperCase()}`,
      employeeCode: req.user.code,
      name: req.user.name,
      department: req.user.department,
      date: value.date,
      message: value.message,
      reply: "",
      status: "Open",
      createdAt: now,
      updatedAt: now,
    };
    tickets.unshift(ticket);
    await store.saveTickets(tickets);

    await store.appendLog({
      type: "ticket.create",
      at: new Date().toISOString(),
      ticketId: ticket.ticketId,
      employeeCode: ticket.employeeCode,
    });

    return res.json({ success: true, ticket });
  }),

  my: asyncHandler(async (req, res) => {
    const tickets = await store.getTickets();
    const mine = tickets.filter((t) => t.employeeCode === req.user.code);
    return res.json({ success: true, tickets: mine });
  }),

  department: asyncHandler(async (req, res) => {
    const tickets = await store.getTickets();
    const list = tickets.filter((t) => t.department === req.user.department);
    return res.json({ success: true, tickets: list });
  }),

  all: asyncHandler(async (req, res) => {
    const tickets = await store.getTickets();
    return res.json({ success: true, tickets });
  }),

  reply: asyncHandler(async (req, res) => {
    const { value, error } = replySchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) return res.status(400).json({ success: false, message: "Invalid input", details: error.details });

    const tickets = await store.getTickets();
    const idx = tickets.findIndex((t) => t.ticketId === value.ticketId);
    if (idx === -1) return res.status(404).json({ success: false, message: "Ticket not found" });

    const ticket = tickets[idx];
    if (req.user.role === "Admin" && ticket.department !== req.user.department) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    tickets[idx] = {
      ...ticket,
      reply: value.reply,
      status: value.status,
      updatedAt: new Date().toISOString(),
    };
    await store.saveTickets(tickets);

    await store.appendLog({
      type: "ticket.reply",
      at: new Date().toISOString(),
      ticketId: value.ticketId,
      by: req.user.code,
      status: value.status,
    });

    return res.json({ success: true, ticket: tickets[idx] });
  }),
};


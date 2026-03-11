import axios from "axios";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";

const client = axios.create({
  baseURL: env.GAS_BASE_URL,
  timeout: 15000,
});

function normalizeAxiosError(e) {
  const status = e?.response?.status;
  const data = e?.response?.data;
  const message =
    typeof data?.message === "string"
      ? data.message
      : e?.message || "Upstream error";
  return new HttpError(status && status >= 400 ? 502 : 502, message, {
    upstreamStatus: status,
  });
}

export const gasApi = {
  async login({ code, pass }) {
    try {
      const res = await client.get("", { params: { action: "login", code, pass } });
      return res.data;
    } catch (e) {
      throw normalizeAxiosError(e);
    }
  },

  async changePassword({ code, newPass }) {
    try {
      const res = await client.get("", {
        params: { action: "changePassword", code, newPass },
      });
      return res.data;
    } catch (e) {
      throw normalizeAxiosError(e);
    }
  },

  async attendance({ code, month }) {
    try {
      const res = await client.get("", {
        params: { action: "attendance", code, month },
      });
      return res.data;
    } catch (e) {
      throw normalizeAxiosError(e);
    }
  },

  // Assumes an existing GAS action that writes to the User_Comments sheet.
  // Expected columns: TicketID, EmpCode, Name, Department, Comment, Reply, Status, Created_Date, Updated_Date
  async createTicket({ code, name, department, comment }) {
    try {
      const res = await client.get("", {
        params: {
          action: "createTicket",
          code,
          name,
          department,
          comment,
        },
      });
      return res.data;
    } catch (e) {
      throw normalizeAxiosError(e);
    }
  },
};


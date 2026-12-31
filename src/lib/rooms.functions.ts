import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import * as rooms from "./rooms.server";

const code = z
  .string()
  .max(8)
  .transform((s) => s.trim().toUpperCase());
const creds = { playerId: z.string().max(64), token: z.string().max(64) };

// These are public on purpose (no sign-up): a player proves who they are with the secret
// token they were given when they created or joined the room.
export const createRoom = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ gameId: z.string().max(40) }).parse(d))
  .handler(async ({ data }) => rooms.createRoom(data.gameId));

export const joinRoom = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code }).parse(d))
  .handler(async ({ data }) => rooms.joinRoom(data.code));

export const getRoom = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code, ...creds }).parse(d))
  .handler(async ({ data }) => rooms.getRoomView(data.code, data));

export const roomAction = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code, ...creds, action: z.string().max(30000) }).parse(d))
  .handler(async ({ data }) => rooms.roomAction(data.code, data, data.action));

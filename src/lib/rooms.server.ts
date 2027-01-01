// Room storage and the game engine loop. Every write goes through mutateRoom, which uses the
// version column as an optimistic lock so simultaneous moves from several phones never clobber
// each other. Bumping the version also broadcasts a "ping" on the room's realtime topic, which the phones listen to.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { randomIdentity } from "@/games/names";
import { GAMES } from "@/games/registry";
import { GameError, type RoomState, type RoomView, type StoredPlayer } from "@/games/types";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
export interface Creds {
  playerId: string;
  token: string;
}

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

async function loadRoom(code: string) {
  const { data, error } = await supabaseAdmin
    .from("rooms")
    .select("id, code, game, version, state")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { ...data, state: data.state as unknown as RoomState };
}

function newPlayer(existing: StoredPlayer[]): StoredPlayer {
  const identity = randomIdentity(
    existing.map((p) => p.name),
    Math.random,
  );
  return {
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    ...identity,
    color: existing.length + 1,
    score: 0,
  };
}

function requirePlayer(state: RoomState, creds: Creds): StoredPlayer {
  const player = state.players.find((p) => p.id === creds.playerId && p.token === creds.token);
  if (!player) throw new GameError("You're not in this room.");
  return player;
}

async function mutateRoom(
  code: string,
  change: (state: RoomState, gameId: string) => RoomState,
): Promise<Result> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = await loadRoom(code);
    if (!row) return fail("Room not found.");
    let next: RoomState;
    try {
      next = change(row.state, row.game);
    } catch (e) {
      if (e instanceof GameError) return fail(e.message);
      throw e;
    }
    const { data, error } = await supabaseAdmin
      .from("rooms")
      .update({ state: next as unknown as NonNullable<Json>, version: row.version + 1 })
      .eq("id", row.id)
      .eq("version", row.version)
      .select("id");
    if (error) throw new Error(error.message);
    if (data.length > 0) return { ok: true };
  }
  return fail("The room is busy, try again.");
}

export async function createRoom(gameId: string): Promise<Result<{ code: string } & Creds>> {
  if (!GAMES[gameId]) return fail("Unknown game.");
  // Rooms are throwaway: clear out yesterday's so codes stay free.
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await supabaseAdmin.from("rooms").delete().lt("created_at", cutoff);

  const host = newPlayer([]);
  const state: RoomState = { hostId: host.id, players: [host], game: null };
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)] ?? "A";
    }
    const { error } = await supabaseAdmin
      .from("rooms")
      .insert({ code, game: gameId, state: state as unknown as NonNullable<Json> });
    if (!error) return { ok: true, code, playerId: host.id, token: host.token };
    if (error.code !== "23505") throw new Error(error.message);
  }
  return fail("Couldn't create a room, try again.");
}

export async function joinRoom(code: string): Promise<Result<Creds>> {
  let joined: StoredPlayer | null = null;
  const result = await mutateRoom(code, (state, gameId) => {
    const logic = GAMES[gameId];
    if (state.game !== null) throw new GameError("This game has already started.");
    if (!logic || state.players.length >= logic.maxPlayers) throw new GameError("This room is full.");
    joined = newPlayer(state.players);
    return { ...state, players: [...state.players, joined] };
  });
  if (!result.ok) return result;
  const player = joined as StoredPlayer | null;
  if (!player) return fail("Couldn't join, try again.");
  return { ok: true, playerId: player.id, token: player.token };
}

export async function getRoomView(code: string, creds: Creds): Promise<Result<{ room: RoomView }>> {
  const row = await loadRoom(code);
  if (!row) return fail("not_found");
  const logic = GAMES[row.game];
  const me = row.state.players.find((p) => p.id === creds.playerId && p.token === creds.token);
  if (!logic) return fail("not_found");
  if (!me) return fail("not_member");
  return {
    ok: true,
    room: {
      id: row.id,
      code: row.code,
      gameId: row.game,
      hostId: row.state.hostId,
      meId: me.id,
      players: row.state.players.map(({ id, name, emoji, color, score }) => ({
        id,
        name,
        emoji,
        color,
        score,
      })),
      minPlayers: logic.minPlayers,
      maxPlayers: logic.maxPlayers,
      game: row.state.game === null ? null : logic.view(row.state.game, me.id),
    },
  };
}

export async function roomAction(code: string, creds: Creds, actionJson: string): Promise<Result> {
  let action: unknown;
  try {
    action = JSON.parse(actionJson);
  } catch {
    return fail("That move isn't allowed.");
  }
  return mutateRoom(code, (state, gameId) => {
    const me = requirePlayer(state, creds);
    const logic = GAMES[gameId];
    if (!logic) throw new GameError("Unknown game.");
    const isHost = me.id === state.hostId;
    const isStart =
      typeof action === "object" && action !== null && "type" in action && action.type === "start";

    if (isStart) {
      if (!isHost) throw new GameError("Only the host can start the game.");
      if (state.game !== null) throw new GameError("The game has already started.");
      if (state.players.length < logic.minPlayers) {
        throw new GameError(`You need ${logic.minPlayers} players to start.`);
      }
      return {
        ...state,
        game: logic.start(
          state.players.map((p) => p.id),
          Math.random,
        ),
      };
    }

    if (state.game === null) throw new GameError("The game hasn't started yet.");
    const result = logic.act(state.game, { playerId: me.id, isHost }, action, Math.random);
    const scores = result.scores ?? {};
    return {
      ...state,
      game: result.state,
      players: state.players.map((p) => ({ ...p, score: p.score + (scores[p.id] ?? 0) })),
    };
  });
}

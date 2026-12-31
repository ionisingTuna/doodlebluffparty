import { describe, expect, it } from "vitest";
import { doodleLiar, newRound, SCORE, type DoodleState } from "@/games/doodle-liar/logic";
import { GameError } from "@/games/types";

const ids = ["a", "b", "c", "d", "e"];
const rng = () => 0.42;
const host = (playerId: string) => ({ playerId, isHost: playerId === "a" });

function play(state: unknown, playerId: string, action: unknown) {
  return doodleLiar.act(state, host(playerId), action, rng);
}

function drawAll(start: DoodleState): DoodleState {
  let state: unknown = start;
  for (let i = 0; i < 10; i++) {
    const drawer = start.order[i % 5] as string;
    state = play(state, drawer, { type: "stroke", points: [0, 0, 100, 100] }).state;
  }
  return state as DoodleState;
}

function voteAll(state: DoodleState, target: (voter: string) => string) {
  let result = { state: state as unknown, scores: undefined as Record<string, number> | undefined };
  for (const voter of ids) {
    const r = play(result.state, voter, { type: "vote", targetId: target(voter) });
    result = { state: r.state, scores: r.scores };
  }
  return { state: result.state as DoodleState, scores: result.scores };
}

describe("Doodle Liar rules", () => {
  it("hides the word from the liar only, and never lets the liar draw first", () => {
    const state = newRound(ids, rng);
    expect(state.order[0]).not.toBe(state.liarId);
    for (const id of ids) {
      const v = doodleLiar.view(state, id);
      expect(v.word).toBe(id === state.liarId ? null : state.word);
      expect(v.liarId).toBeNull();
    }
  });

  it("gives each player one stroke per turn, twice round, then opens voting", () => {
    const start = newRound(ids, rng);
    const second = start.order[1] as string;
    expect(() => play(start, second, { type: "stroke", points: [0, 0, 1, 1] })).toThrow(GameError);
    const done = drawAll(start);
    expect(done.strokes).toHaveLength(10);
    expect(done.phase).toBe("voting");
  });

  it("liar survives the vote: liar wins", () => {
    const state = drawAll(newRound(ids, rng));
    const innocent = ids.find((id) => id !== state.liarId) as string;
    const other = ids.find((id) => id !== state.liarId && id !== innocent) as string;
    const r = voteAll(state, (voter) => (voter === innocent ? other : innocent));
    expect(r.state.phase).toBe("result");
    expect(r.state.winner).toBe("liar");
    expect(r.scores).toEqual({ [state.liarId]: SCORE.survive });
  });

  it("liar caught and guesses wrong: players win", () => {
    const state = drawAll(newRound(ids, rng));
    const innocent = ids.find((id) => id !== state.liarId) as string;
    const voted = voteAll(state, (voter) => (voter === state.liarId ? innocent : state.liarId));
    expect(voted.state.phase).toBe("guess");
    const r = play(voted.state, state.liarId, { type: "guess", guess: "definitely wrong" });
    const end = r.state as DoodleState;
    expect(end.winner).toBe("players");
    expect(Object.keys(r.scores ?? {}).sort()).toEqual(ids.filter((id) => id !== state.liarId));
  });

  it("liar caught but guesses the word: liar steals the win", () => {
    const state = drawAll(newRound(ids, rng));
    const innocent = ids.find((id) => id !== state.liarId) as string;
    const voted = voteAll(state, (voter) => (voter === state.liarId ? innocent : state.liarId));
    const r = play(voted.state, state.liarId, { type: "guess", guess: ` ${state.word.toUpperCase()} ` });
    const end = r.state as DoodleState;
    expect(end.winner).toBe("liar");
    expect(end.stolen).toBe(true);
    expect(r.scores).toEqual({ [state.liarId]: SCORE.steal });
  });

  it("rejects voting for yourself", () => {
    const state = drawAll(newRound(ids, rng));
    expect(() => play(state, "a", { type: "vote", targetId: "a" })).toThrow(GameError);
  });
});

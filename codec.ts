import { Chess } from "chess.js";
import { parseGames } from "@mliebelt/pgn-parser";

export function mapping(board: Chess) {
  const legal = board
    .moves({ verbose: true })
    .sort((a, b) => (a.lan < b.lan ? 1 : a.lan > b.lan ? -1 : 0));
  const n = legal.length;
  const k = n ? Math.floor(Math.log2(n)) : 0;
  const size = n ? 2 ** k : 0;
  const choices = legal.slice(0, size).map((move, i) => {
    const value = i % 2 ? size - 1 - Math.floor(i / 2) : i / 2;
    return { move, bits: k ? value.toString(2).padStart(k, "0") : "" };
  });
  return { n, k, choices, excluded: legal.slice(size) };
}

type Ply = {
  game: number;
  ply: number;
  before: string;
  after: string;
  san: string;
  uci: string;
  bits: string;
};
export type Output = {
  text: string;
  pgn: string;
  steps: Ply[];
  padding: number;
  games: number;
};

function record(
  game: number,
  ply: number,
  choice: ReturnType<typeof mapping>["choices"][number],
): Ply {
  const { before, after, san, lan } = choice.move;
  return { game, ply, before, after, san, uci: lan, bits: choice.bits };
}

function exportGame(board: Chess) {
  const result = board.isCheckmate()
    ? board.turn() === "w"
      ? "0-1"
      : "1-0"
    : board.isDraw()
      ? "1/2-1/2"
      : "*";
  board.setHeader("Result", result);
  return board.pgn({ maxWidth: 78 });
}

export function encode(text: string): Output {
  if (/[\ud800-\udfff]/u.test(text)) throw Error("Invalid Unicode input.");
  const bits = Array.from(new TextEncoder().encode(text), (b) =>
    b.toString(2).padStart(8, "0"),
  ).join("");
  const steps: Ply[] = [],
    games: string[] = [];
  let index = 0;
  while (index < bits.length) {
    const board = new Chess();
    let ply = 0;
    while (index < bits.length && !board.isGameOver()) {
      const { k, choices } = mapping(board);
      const group = bits.slice(index, index + k).padEnd(k, "0");
      const choice = choices.find((c) => c.bits === group)!;
      board.move(choice.move);
      steps.push(record(games.length + 1, ++ply, choice));
      index += k;
    }
    games.push(exportGame(board));
  }
  return {
    text,
    pgn: games.join("\n\n"),
    steps,
    padding: index - bits.length,
    games: games.length,
  };
}

export function recover(bits: string) {
  const padding = bits.length % 8;
  if (bits.slice(bits.length - padding).includes("1"))
    throw Error(
      "Invalid padding. The incomplete final byte must contain only zeros.",
    );
  const bytes = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  try {
    return {
      text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        bytes,
      ),
      padding,
    };
  } catch {
    throw Error("The moves do not form valid UTF-8.");
  }
}

export function decode(pgn: string): Output {
  if (!pgn.trim()) throw Error("Enter PGN moves to decrypt.");
  let parsed: ReturnType<typeof parseGames>;
  try {
    parsed = parseGames(pgn.trim());
  } catch {
    throw Error("Invalid PGN. Check the move notation and game separators.");
  }
  const steps: Ply[] = [],
    games: string[] = [];
  for (const game of parsed) {
    const board = new Chess();
    if (!game.moves.length) throw Error("Each game needs at least one move.");
    for (const [i, entry] of game.moves.entries()) {
      const san = entry.notation.notation.replace(/^0-0(-0)?/, (s) =>
        s.replaceAll("0", "O"),
      );
      const where = "Game " + (games.length + 1) + ", ply " + (i + 1);
      if (board.isGameOver()) throw Error(where + " follows a finished game.");
      const { choices } = mapping(board);
      let move;
      try {
        move = board.move(san, { strict: true });
      } catch {
        throw Error(where + " has an illegal move (" + san + ").");
      }
      const choice = choices.find((c) => c.move.lan === move.lan);
      if (!choice) throw Error(where + " has an unmapped move (" + san + ").");
      steps.push(record(games.length + 1, i + 1, choice));
    }
    games.push(exportGame(board));
  }
  if (!steps.length) throw Error("No moves found.");
  return {
    ...recover(steps.map((s) => s.bits).join("")),
    steps,
    pgn: games.join("\n\n"),
    games: games.length,
  };
}

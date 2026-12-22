import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { encode, decode, mapping, recover } from "./codec";

test("20 opening moves → 16 choices → 4 bits, alternating low and high", () => {
  const { n, k, choices } = mapping(new Chess());
  assert.deepEqual([n, choices.length, k], [20, 16, 4]);
  assert.deepEqual(
    choices.map((c) => parseInt(c.bits, 2)),
    [0, 15, 1, 14, 2, 13, 3, 12, 4, 11, 5, 10, 6, 9, 7, 8],
  );
});
test("A = 01000001 = 1. e4 Nh6", () => {
  assert.deepEqual(
    encode("A").steps.map((s) => [s.bits, s.san]),
    [
      ["0100", "e4"],
      ["0001", "Nh6"],
    ],
  );
  assert.equal(decode("1. e4 Nh6").text, "A");
  assert.equal(
    decode('[Event "Ignored"]\n\n1. e4 {note} (1. d4) Nh6 *').text,
    "A",
  );
});
for (const text of ["hello world!", "♟️🙂🌍", "\uFEFF\0\r\nא"])
  test("UTF-8 round trip " + JSON.stringify(text), () => {
    const result = encode(text);
    assert.equal(decode(result.pgn).text, text);
  });
test("multiple games, forced plies, and partial bytes across games", () => {
  const text = "hello world!".repeat(23);
  const result = encode(text);
  assert.ok(result.games > 1);
  assert.ok(
    result.steps
      .filter((s) => s.game === 1)
      .map((s) => s.bits)
      .join("").length % 8,
  );
  const forced = result.steps.find((s) => !s.bits)!;
  assert.equal(mapping(new Chess(forced.before)).n, 1);
  assert.equal(decode(result.pgn).text, text);
});
test("promotion suffixes are sorted descending", () => {
  const { choices, excluded } = mapping(
    new Chess("7k/P7/8/8/8/8/8/4K3 w - - 0 1"),
  );
  assert.deepEqual(
    [...choices.map((c) => c.move), ...excluded]
      .map((m) => m.lan)
      .filter((s) => s.startsWith("a7")),
    ["a7a8r", "a7a8q", "a7a8n", "a7a8b"],
  );
});
test("right padding and strict rejection", () => {
  const r = encode("hello world!");
  assert.equal(r.padding, 2);
  assert.ok(r.steps.at(-1)!.bits.endsWith("00"));
  assert.equal(recover("01000001000").text, "A");
  assert.throws(() => decode("1. e4"), /padding/);
  assert.throws(() => decode("1. h3 h6"), /UTF-8/);
  assert.throws(() => decode("1. a4"), /unmapped/);
  assert.throws(() => decode("1. e5"), /illegal/);
  for (const input of ["", "garbage", "1. e4 Nh6 ??? broken"])
    assert.throws(() => decode(input));
});

import { useEffect, useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Chessboard, defaultPieces } from "react-chessboard";
import { Chess } from "chess.js";
import {
  ArrowRight,
  Copy,
  Download,
  Upload,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  CodeXml,
  FileInput,
  FileOutput,
  X,
  Table2,
  FileText,
  RefreshCw,
} from "lucide-react";
import { mapping, type Output } from "./codec";
import "@fontsource-variable/inter/index.css";
import "./style.css";

import knight from "./knight.png";
import { parseGames } from "@mliebelt/pgn-parser";
import { sound, unlock } from "./audio";
function App() {
  const [panel, view] = useState("p0");
  const [muted, mute] = useState(false);
  const [squares, color] = useState<string[]>([]);
  const [arrows, mark] = useState<
    { startSquare: string; endSquare: string; color: string }[]
  >([]);
  const start = useRef("");
  function square(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect(),
      x = Math.floor((8 * (e.clientX - r.left)) / r.width),
      y = Math.floor((8 * (e.clientY - r.top)) / r.height);
    return x < 0 || y < 0 || x > 7 || y > 7
      ? ""
      : "abcdefgh"[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y);
  }

  const [route, routeTo] = useState(location.hash);
  const enc = route === "#encrypt" || route === "#encode";
  const home = !enc && route !== "#decrypt" && route !== "#decode";
  const [filename, nameFile] = useState("");
  const [drag, dragging] = useState(false);
  const request = useRef(0);
  useEffect(() => {
    const navigate = () => {
      cancel();
      routeTo(location.hash);
      view("p0");
      set(1);
      dragging(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const [drafts, edit] = useState(["", ""]);
  const input = drafts[enc ? 0 : 1];
  const [outputs, save] = useState<(Output | null)[]>([null, null]);
  const out = outputs[enc ? 0 : 1];
  const steps = out?.steps ?? [];
  const [pos, set] = useState(1);
  const [playing, play] = useState(false);
  const [flip, rotate] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [notice, notify] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const worker = useRef<Worker | null>(null);
  const echoBits = useMemo(() => {
    const bits = steps
      .slice()
      .reverse()
      .map((x) => x.bits || " ")
      .join(" ");
    return bits
      ? (bits + " ").repeat(Math.max(2, Math.ceil(100 / bits.length)))
      : "";
  }, [out]);
  const current = steps[pos - 1];
  const active = current ?? steps[0];
  const map = useMemo(() => mapping(new Chess(active?.before)), [active]);
  const game = active?.game ?? 1;
  useEffect(() => {
    mark([]);
    color([]);
    start.current = "";
  }, [pos, out, route]);
  function jump(i: number) {
    if (!muted && i !== pos && steps[i - 1]) sound(steps[i - 1].san);

    play(false);
    set(Math.min(steps.length, Math.max(0, i)));
  }
  function cancel() {
    request.current++;
    worker.current?.terminate();
    wait(false);
    play(false);
    fail("");
  }
  function change(value: string, filename = "") {
    if (!enc) nameFile(filename);
    if (value === input) {
      cancel();
      return;
    }
    cancel();
    set(0);
    save(enc ? [null, outputs[1]] : [outputs[0], null]);
    edit(enc ? [value, drafts[1]] : [drafts[0], value]);
  }
  async function load(files: FileList) {
    cancel();
    const id = request.current;
    const f = files[0];
    try {
      if (files.length !== 1 || !f || !/[.](pgn|txt)$/i.test(f.name))
        throw Error("Choose one .pgn or .txt file.");
      const v = await f.text();
      if (id !== request.current) return;
      if (!v.trim() || !parseGames(v.trim()).some((g) => g.moves.length))
        throw Error();
      change(v, f.name);
    } catch {
      if (id !== request.current) return;
      change("");
      fail("Choose a readable .pgn or .txt file containing chess moves.");
    }
  }
  function run(value: string) {
    unlock();
    cancel();
    if ((!value.trim() && !enc) || !value.length) {
      fail(enc ? "Enter a message." : "Enter PGN moves.");
      return;
    }
    wait(true);
    const w = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.postMessage({ input: value, encode: enc });
    w.onmessage = ({ data }) => {
      cancel();
      const r = data.result ?? null;
      save(enc ? [r, outputs[1]] : [outputs[0], r]);
      set(r ? 1 : 0);
      if (r && !muted) sound(r.steps[0].san);
      if (data.error) fail(data.error);
    };
    w.onerror = () => {
      cancel();
      fail("Unable to run the local converter.");
    };
  }
  useEffect(() => {
    if (!playing || home) return;
    const id = setTimeout(
      () =>
        pos >= steps.length
          ? play(false)
          : (muted || sound(steps[pos].san), set(pos + 1)),
      850,
    );
    return () => clearTimeout(id);
  }, [playing, pos, steps.length, muted]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        home ||
        !out ||
        e.altKey ||
        (e.target as HTMLElement).matches("textarea,input,select")
      )
        return;
      if (e.key === "ArrowLeft") jump(pos - 1);
      if (e.key === "ArrowRight") jump(pos + 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".scroll").forEach((box) => {
      const item = box.querySelector<HTMLElement>(".selected");
      if (!item) {
        box.scrollTop = 0;
        return;
      }

      const offset =
        item.getBoundingClientRect().top - box.getBoundingClientRect().top;
      if (offset < 0 || offset + item.offsetHeight > box.clientHeight)
        box.scrollTop += offset + item.offsetHeight / 2 - box.clientHeight / 2;
    });
  }, [pos, out, panel]);
  useEffect(() => {
    const id = setTimeout(() => notify(""), 2200);
    return () => clearTimeout(id);
  }, [notice]);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard");
    } catch {
      notify("Clipboard unavailable");
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([out!.pgn], { type: "application/x-chess-pgn" }),
    );
    a.download = "chesscode.pgn";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const highlight = current
    ? {
        [current.uci.slice(0, 2)]: { backgroundColor: "#f8db91" },
        [current.uci.slice(2, 4)]: { backgroundColor: "#ffbf68" },
      }
    : {};
  return (
    <>
      <header>
        <nav>
          <a className="logo" href="#">
            <strong>
              <span>
                <CodeXml />
              </span>
              ChessCode
            </strong>
          </a>
          {!home && (
            <div className="tabs">
              <a href="#encrypt" aria-current={enc ? "page" : undefined}>
                <FileOutput />
                Encrypt
              </a>
              <a href="#decrypt" aria-current={!enc ? "page" : undefined}>
                <FileInput />
                Decrypt
              </a>
            </div>
          )}
          <div className="right">
            <small>Runs locally</small>
            <button
              title={muted ? "Enable sound" : "Mute sound"}
              onClick={() => {
                if (muted) sound("");
                mute(!muted);
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          </div>
        </nav>
      </header>
      {home ? (
        <main className="landing">
          <div>
            <h1>ChessCode</h1>
            <img src={knight} alt="" width="1280" height="1280" />
            <p>
              Encrypt a message into chess moves.
              <br />
              Decrypt the moves to read it again.
            </p>

            <div className="actions">
              <a className="primary" href="#encrypt">
                Encrypt message <ArrowRight />
              </a>
              <a href="#decrypt">
                Decrypt PGN <ArrowRight />
              </a>
            </div>
          </div>
        </main>
      ) : (
        <main
          key={route}
          className={"desk " + panel + " " + (out ? "ready" : "waiting")}
        >
          <div className="panels">
            {["Input", "Moves", "Mapping", "Bits"].map((title, i) => (
              <button
                key={title}
                aria-pressed={panel === "p" + i}
                onClick={() => view("p" + i)}
              >
                {title}
              </button>
            ))}
          </div>
          <div className="workspace">
            <aside>
              <section className="entry">
                <h1>
                  {enc ? "Message" : out ? "Decrypted message" : "PGN input"}
                  {!enc && !out && (
                    <button
                      className="end"
                      disabled={busy}
                      onClick={() => file.current?.click()}
                    >
                      <Upload />
                      Upload PGN
                    </button>
                  )}
                  {!enc && out && (
                    <button
                      className="end"
                      title="Copy message"
                      onClick={() => copy(out.text)}
                    >
                      <Copy />
                    </button>
                  )}
                </h1>

                <input
                  type="file"
                  hidden
                  ref={file}
                  accept=".pgn,.txt"
                  onChange={(e) => {
                    if (e.target.files?.length) void load(e.target.files);
                    e.target.value = "";
                  }}
                />
                <div
                  className={drag ? "drop over" : "drop"}
                  onDragOver={(e) => {
                    if (!enc && !out && !busy) {
                      e.preventDefault();
                      dragging(true);
                    }
                  }}
                  onDragLeave={() => dragging(false)}
                  onDrop={(e) => {
                    if (!enc && !out && !busy) {
                      e.preventDefault();
                      dragging(false);
                      void load(e.dataTransfer.files);
                    }
                  }}
                >
                  {!enc && out ? (
                    <pre>{out.text || "(empty)"}</pre>
                  ) : !enc && filename ? (
                    <div className="loaded">
                      <FileText />
                      {filename}
                      <button
                        aria-label="Remove file"
                        onClick={() => change("")}
                      >
                        <X />
                      </button>
                    </div>
                  ) : (
                    <textarea
                      disabled={!!out || busy}
                      aria-label={enc ? "Message" : "PGN input"}
                      id="draft"
                      value={input}
                      onChange={(e) => change(e.target.value)}
                      spellCheck={false}
                      placeholder={
                        enc
                          ? "Type your message here…"
                          : "Paste PGN here or drop a .pgn file…"
                      }
                    />
                  )}
                </div>
                {error && <div role="alert">{error}</div>}
                {!out && (
                  <button
                    className="primary"
                    disabled={!busy && !(enc ? input : input.trim())}
                    onClick={() => (busy ? cancel() : run(input))}
                  >
                    {busy
                      ? "Cancel conversion"
                      : enc
                        ? "Encrypt message"
                        : "Decrypt PGN"}
                    <ArrowRight />
                  </button>
                )}
                {out && (
                  <button
                    className="again"
                    onClick={() => {
                      change("");
                      view("p0");
                      requestAnimationFrame(() =>
                        document.getElementById("draft")?.focus(),
                      );
                    }}
                  >
                    <RefreshCw />
                    {enc ? "Encrypt another message" : "Decrypt another PGN"}
                  </button>
                )}
              </section>

              <section className="moves">
                <h2>
                  <FileText />
                  Game PGN{out && <small>{steps.length} plies</small>}
                </h2>
                <div className="scroll notation">
                  {!out ? (
                    <div className="hint">
                      <FileText />
                      Your game moves will appear here.
                    </div>
                  ) : (
                    steps.map(
                      (s, i) =>
                        s.ply % 2 === 1 && (
                          <div className="pair" key={i}>
                            {s.ply === 1 && out.games > 1 && (
                              <b>Game {s.game}</b>
                            )}
                            <span>{(s.ply + 1) / 2}.</span>
                            {steps
                              .slice(
                                i,
                                i + (steps[i + 1]?.game === s.game ? 2 : 1),
                              )
                              .map((m, j) => (
                                <button
                                  key={j}
                                  onClick={() => jump(i + j + 1)}
                                  className={
                                    pos === i + j + 1 ? "selected" : ""
                                  }
                                >
                                  {m.san}
                                </button>
                              ))}
                          </div>
                        ),
                    )
                  )}
                </div>
                <footer>
                  <button disabled={!out} onClick={() => copy(out!.pgn)}>
                    <Copy />
                    Copy PGN
                  </button>
                  <button disabled={!out} onClick={download}>
                    <Download />
                    Download
                  </button>
                </footer>
              </section>
            </aside>

            <>
              <section className="board" inert={!out}>
                <h2>
                  <span className="caption">Replay</span>
                  {out?.games === 1 && current && (
                    <code>
                      {current.bits || "Forced"} → {current.san}
                    </code>
                  )}
                  {out && out.games > 1 && (
                    <select
                      aria-label="Game"
                      value={game}
                      onChange={(e) =>
                        jump(
                          steps.findIndex(
                            (s) => s.game === Number(e.target.value),
                          ) + 1,
                        )
                      }
                    >
                      {Array.from({ length: out.games }, (_, i) => (
                        <option key={i} value={i + 1}>
                          Game {i + 1}
                        </option>
                      ))}
                    </select>
                  )}
                  <small>
                    Ply {out ? pos : 0} of {steps.length}
                  </small>

                  <button title="Flip board" onClick={() => rotate(!flip)}>
                    <RefreshCw />
                  </button>
                </h2>
                <div
                  className="squares"
                  title="Right-click to highlight, right-drag for arrows. Click to clear."
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    if (!out) return;
                    if (e.button !== 2 && e.pointerType !== "touch") {
                      mark([]);
                      color([]);
                      return;
                    }
                    e.preventDefault();
                    play(false);
                    start.current = square(e);
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerCancel={() => (start.current = "")}
                  onPointerUp={(e) => {
                    const a = start.current,
                      b = square(e);
                    start.current = "";
                    if (!a || !b) return;
                    if (a === b) {
                      color((old) =>
                        old.includes(a)
                          ? old.filter((x) => x !== a)
                          : [...old, a],
                      );
                      return;
                    }
                    const rest = arrows.filter(
                      (x) => x.startSquare !== a || x.endSquare !== b,
                    );
                    mark(
                      rest.length === arrows.length
                        ? [
                            ...rest,
                            { startSquare: a, endSquare: b, color: "#e66224" },
                          ]
                        : rest,
                    );
                  }}
                >
                  <Chessboard
                    options={{
                      position: current?.after ?? new Chess().fen(),
                      boardOrientation: flip ? "black" : "white",
                      allowDragging: false,
                      allowDrawingArrows: false,
                      arrows,
                      lightSquareStyle: { backgroundColor: "#f3eedf" },
                      darkSquareStyle: { backgroundColor: "#718fab" },
                      squareStyles: {
                        ...highlight,
                        ...Object.fromEntries(
                          squares.map((s) => [
                            s,
                            { backgroundColor: "#ef705d" },
                          ]),
                        ),
                      },
                      lightSquareNotationStyle: { color: "#4d7966" },
                      darkSquareNotationStyle: { color: "#fff" },
                      showAnimations: !matchMedia(
                        "(prefers-reduced-motion: reduce)",
                      ).matches,
                      animationDurationInMs: 180,
                    }}
                  />
                </div>
                <input
                  aria-label="Replay position"
                  type="range"
                  min={0}
                  max={steps.length}
                  value={pos}
                  disabled={!out}
                  onChange={(e) => jump(+e.target.value)}
                  style={{
                    background:
                      "linear-gradient(to right,#22674f " +
                      (pos / (steps.length || 1)) * 100 +
                      "%,#e2e7e3 0)",
                  }}
                />
                <div className="controls">
                  <button title="Start" disabled={!pos} onClick={() => jump(0)}>
                    <SkipBack />
                  </button>
                  <button
                    title="Previous move"
                    disabled={!pos}
                    onClick={() => jump(pos - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    className="play"
                    title={playing ? "Pause" : "Play"}
                    disabled={!out}
                    onClick={() => {
                      unlock();
                      if (pos === steps.length) set(0);
                      play(!playing);
                    }}
                  >
                    {playing ? <Pause /> : <Play />}
                  </button>
                  <button
                    title="Next move"
                    disabled={pos >= steps.length}
                    onClick={() => jump(pos + 1)}
                  >
                    <ChevronRight />
                  </button>
                  <button
                    title="End"
                    disabled={pos >= steps.length}
                    onClick={() => jump(steps.length)}
                  >
                    <SkipForward />
                  </button>
                </div>
              </section>
              <section className="mapping">
                <h2>
                  <Table2 />
                  Move mapping
                </h2>
                <div className="stats">
                  {[
                    [map.n, "Legal moves"],
                    [map.choices.length, "Choices"],
                    [map.k, "Bits"],
                  ].map(([v, label]) => (
                    <div key={label}>
                      <b>{v}</b>
                      {label}
                    </div>
                  ))}
                </div>
                <div className="row labels">
                  <span>Bits</span>
                  <span>UCI</span>
                  <span>Move</span>
                </div>
                <div className="scroll">
                  {[
                    ...map.choices,
                    ...map.excluded.map((move) => ({ move, bits: null })),
                  ].map(({ move, bits }) => (
                    <div
                      key={move.lan}
                      className={
                        "row " +
                        (bits === null
                          ? "excluded"
                          : current?.uci === move.lan
                            ? "selected"
                            : "")
                      }
                    >
                      <span>
                        {bits ?? "-"}
                        {bits === "" ? "Forced" : ""}
                      </span>
                      <span>{move.lan}</span>
                      <b>{move.san}</b>
                    </div>
                  ))}
                </div>
              </section>
            </>
          </div>

          <section className="stream" aria-label="Bitstream">
            {out && (
              <div className="echo" aria-hidden="true">
                {[0, 1, 2, 3].map((n) => (
                  <div
                    key={n}
                    style={{
                      transform:
                        "translateX(" + (pos + 5) * (n % 2 ? 45 : 29) + "px)",
                    }}
                  >
                    {echoBits}
                  </div>
                ))}
              </div>
            )}

            <div
              className="groups"
              style={{ transform: "translateX(" + pos * 128 + "px)" }}
            >
              {steps.slice(Math.max(0, pos - 6), pos + 5).map((s, j) => {
                const i = j + Math.max(0, pos - 6);
                const pad = i === steps.length - 1 ? out!.padding : 0;
                return (
                  <button
                    title={"Ply " + (i + 1) + " · " + s.san}
                    tabIndex={Math.abs(i + 1 - pos) <= 1 ? 0 : -1}
                    key={i}
                    style={{
                      transform: "translateX(" + -128 * (i + 1) + "px)",
                    }}
                    className={i + 1 === pos ? "selected" : ""}
                    onClick={() => jump(i + 1)}
                  >
                    <span>
                      {s.bits.slice(0, s.bits.length - pad) ||
                        (!s.bits ? "-" : "")}
                      {pad > 0 && <u>{s.bits.slice(-pad)}</u>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      )}
      {notice && <div role="status">{notice}</div>}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

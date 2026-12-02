import { MousePointer2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Dev-only prototype: agents building a page with multiplayer cursors.
 * Scripted (labelled as such on the page); each agent runs its own async
 * script at the same time as the others, and the run stops at a human gate.
 */

type AgentId = "planner" | "designer" | "builder" | "tester";
type Pt = { x: number; y: number };
type BlockId = "nav" | "copy" | "image" | "card1" | "card2" | "card3";
type BlockState = "none" | "drawing" | "wire" | "styled";

const AGENTS: AgentId[] = ["planner", "designer", "builder", "tester"];
const START: Record<AgentId, Pt> = {
  planner: { x: 8, y: 92 },
  designer: { x: 36, y: 96 },
  builder: { x: 64, y: 94 },
  tester: { x: 90, y: 90 },
};
// Block boxes in % of the canvas.
const BOX: Record<BlockId, { x: number; y: number; w: number; h: number }> = {
  nav: { x: 4, y: 4, w: 92, h: 8 },
  copy: { x: 4, y: 18, w: 50, h: 34 },
  image: { x: 58, y: 18, w: 38, h: 34 },
  card1: { x: 4, y: 58, w: 29, h: 30 },
  card2: { x: 35.5, y: 58, w: 29, h: 30 },
  card3: { x: 67, y: 58, w: 29, h: 30 },
};
const ORDER: BlockId[] = ["nav", "copy", "image", "card1", "card2", "card3"];
const CARD_LABELS = ["Today’s menu", "Order ahead", "Find us"];

class Aborted extends Error {}

export default function LabCursors() {
  const [business, setBusiness] = useState("a bakery that takes orders online");
  const [run, setRun] = useState(0);
  const [cursor, setCursor] = useState<Record<AgentId, Pt & { ms: number; busy: boolean }>>(() =>
    Object.fromEntries(AGENTS.map((a) => [a, { ...START[a], ms: 0, busy: false }])) as never,
  );
  const [blocks, setBlocks] = useState<Record<BlockId, BlockState>>(
    () => Object.fromEntries(ORDER.map((b) => [b, "none"])) as never,
  );
  const [text, setText] = useState({ headline: "", sub: "", cards: ["", "", ""] });
  const [cta, setCta] = useState<"none" | "placed" | "pressed">("none");
  const [phone, setPhone] = useState(false);
  const [checks, setChecks] = useState<string[]>([]);
  const [log, setLog] = useState<{ who: AgentId | "you"; what: string }[]>([]);
  const [stage, setStage] = useState<"idle" | "building" | "gate" | "shipped">("idle");
  const gate = useRef<(() => void) | null>(null);

  // A new run: reset everything here (an event), then the effect plays the script.
  const start = useCallback(() => {
    setCursor(Object.fromEntries(AGENTS.map((a) => [a, { ...START[a], ms: 0, busy: false }])) as never);
    setBlocks(Object.fromEntries(ORDER.map((b) => [b, "none"])) as never);
    setText({ headline: "", sub: "", cards: ["", "", ""] });
    setCta("none");
    setPhone(false);
    setChecks([]);
    setLog([]);
    setStage("building");
    setRun((r) => r + 1);
  }, []);

  useEffect(() => {
    if (run === 0) return;
    const ctl = new AbortController();
    const sleep = (ms: number) =>
      new Promise<void>((res, rej) => {
        const t = setTimeout(res, ms);
        ctl.signal.addEventListener("abort", () => {
          clearTimeout(t);
          rej(new Aborted());
        });
      });
    const say = (who: AgentId | "you", what: string) => setLog((l) => [...l, { who, what }]);
    const move = async (a: AgentId, p: Pt, ms = 700) => {
      setCursor((c) => ({ ...c, [a]: { ...p, ms, busy: c[a].busy } }));
      await sleep(ms + 60);
    };
    const busy = (a: AgentId, on: boolean) => setCursor((c) => ({ ...c, [a]: { ...c[a], busy: on } }));
    const type = async (a: AgentId, set: (s: string) => void, full: string, cps = 38) => {
      busy(a, true);
      for (let i = 1; i <= full.length; i++) {
        set(full.slice(0, i));
        await sleep(1000 / cps);
      }
      busy(a, false);
    };
    const placed = new Set<BlockId>();
    const waitFor = async (b: BlockId) => {
      while (!placed.has(b)) await sleep(80);
    };
    const styled = new Set<BlockId>();
    let cardsDone = 0;
    const waitStyled = async (b: BlockId) => {
      while (!styled.has(b)) await sleep(80);
    };

    const subject = business.trim() || "your business";
    const planner = async () => {
      say("planner", `lays out a page for ${subject}`);
      for (const b of ORDER) {
        const r = BOX[b];
        await move("planner", { x: r.x, y: r.y }, 520);
        setBlocks((s) => ({ ...s, [b]: "drawing" }));
        await move("planner", { x: r.x + r.w, y: r.y + r.h }, 620);
        setBlocks((s) => ({ ...s, [b]: "wire" }));
        placed.add(b);
      }
      await move("planner", START.planner, 600);
      say("planner", "hands the layout to the designer");
    };
    const designer = async () => {
      await waitFor("nav");
      say("designer", "sets type, colour and spacing");
      for (const b of ORDER) {
        await waitFor(b);
        const r = BOX[b];
        await move("designer", { x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 }, 560);
        busy("designer", true);
        await sleep(220);
        setBlocks((s) => ({ ...s, [b]: "styled" }));
        styled.add(b);
        busy("designer", false);
      }
      await move("designer", START.designer, 600);
    };
    const builder = async () => {
      await waitStyled("copy");
      say("builder", "writes the copy and wires the button");
      const r = BOX.copy;
      await move("builder", { x: r.x + 3, y: r.y + 8 }, 600);
      await type("builder", (s) => setText((t) => ({ ...t, headline: s })), `Order from ${subject}`);
      await move("builder", { x: r.x + 3, y: r.y + 20 }, 300);
      await type("builder", (s) => setText((t) => ({ ...t, sub: s })), "Pick it, pay for it, pick it up.", 46);
      await move("builder", { x: r.x + 6, y: r.y + 28 }, 360);
      setCta("placed");
      await sleep(250);
      for (let i = 0; i < 3; i++) {
        const id = (["card1", "card2", "card3"] as const)[i];
        await waitStyled(id);
        const c = BOX[id];
        await move("builder", { x: c.x + 3, y: c.y + 6 }, 480);
        await type(
          "builder",
          (s) => setText((t) => ({ ...t, cards: t.cards.map((v, j) => (j === i ? s : v)) })),
          CARD_LABELS[i],
          44,
        );
        cardsDone++;
      }
      await move("builder", START.builder, 600);
    };
    const tester = async () => {
      await waitStyled("card3");
      while (cardsDone < 3) await sleep(100);
      say("tester", "clicks through it and checks it on a phone");
      const r = BOX.copy;
      await move("tester", { x: r.x + 10, y: r.y + 30 }, 700);
      setCta("pressed");
      await sleep(300);
      setCta("placed");
      setChecks((c) => [...c, "the button opens the order form"]);
      await move("tester", { x: 96, y: 50 }, 600);
      busy("tester", true);
      setPhone(true);
      await sleep(900);
      setChecks((c) => [...c, "the layout holds on a phone"]);
      setPhone(false);
      busy("tester", false);
      await sleep(500);
      await move("tester", START.tester, 600);
      setChecks((c) => [...c, "ready for a person to approve"]);
    };

    (async () => {
      try {
        await sleep(0);
        await Promise.all([planner(), designer(), builder(), tester()]);
        say("tester", "stops at the human gate: nothing ships without a yes");
        setStage("gate");
        await new Promise<void>((res, rej) => {
          gate.current = res;
          ctl.signal.addEventListener("abort", () => rej(new Aborted()));
        });
        say("you", "approve it");
        setStage("shipped");
      } catch (e) {
        if (!(e instanceof Aborted)) throw e;
      }
    })();
    return () => ctl.abort();
    // business is read when a run starts, not while it runs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const canvasW = phone ? "w-[34%]" : "w-full";
  return (
    <main className="page-width pt-24 pb-24">
      <h1 className="font-display text-3xl">Lab: agents building a page</h1>
      <p className="mt-2 text-sm text-dim">A scripted demo. Nothing here is generated; it shows how a build moves from layout to a person’s yes.</p>
      <form
        className="mt-6 flex flex-wrap items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <label className="text-sm" htmlFor="biz">
          Build a page for
        </label>
        <input
          id="biz"
          value={business}
          onChange={(e) => setBusiness(e.target.value)}
          className="min-w-64 rounded-sm border border-ui-line bg-transparent px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-sm border border-ui-line px-4 py-2 text-sm">
          {stage === "idle" ? "Start" : "Run again"}
        </button>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* The browser window */}
        <div className="rounded-lg border border-rule bg-ink-2">
          <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
            <span className="mono text-label text-dim">
              {stage === "shipped" ? "live: your-app.example" : "preview: draft"}
            </span>
          </div>
          <div className="relative aspect-[16/10] overflow-hidden">
            <div className={cn("relative mx-auto h-full transition-[width] duration-700", canvasW)}>
              {ORDER.map((b) => {
                const r = BOX[b];
                const st = blocks[b];
                return (
                  <div
                    key={b}
                    className={cn(
                      "absolute rounded-md transition-[background-color,border-color,opacity] duration-300",
                      st === "none" && "opacity-0",
                      st === "drawing" && "border border-dashed border-paper/70 opacity-100",
                      st === "wire" && "border border-dashed border-ui-line opacity-100",
                      st === "styled" && "border border-rule bg-ink-3 opacity-100",
                      b === "image" && st === "styled" && "bg-lime/20",
                    )}
                    style={
                      phone
                        ? { left: "6%", width: "88%", top: `${4 + ORDER.indexOf(b) * 16}%`, height: "13%" }
                        : { left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` }
                    }
                  >
                    {b === "nav" && st === "styled" ? (
                      <span className="absolute top-1/2 left-3 -translate-y-1/2 font-display text-sm">{business.split(" ").slice(-1)}</span>
                    ) : null}
                    {b === "copy" ? (
                      <div className="flex h-full flex-col gap-2 p-4">
                        <span className="font-display text-2xl leading-tight">{text.headline}</span>
                        <span className="text-sm text-dim">{text.sub}</span>
                        {cta !== "none" ? (
                          <span
                            className={cn(
                              "mt-auto self-start rounded-md bg-lime px-3 py-1 text-sm text-ink transition-transform",
                              cta === "pressed" && "scale-95",
                            )}
                          >
                            Order now
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    {b.startsWith("card") ? (
                      <span className="absolute top-3 left-3 font-display text-lg">
                        {text.cards[Number(b.slice(-1)) - 1]}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {AGENTS.map((a) => (
              <div
                key={a}
                aria-hidden="true"
                className="pointer-events-none absolute z-10 flex items-start gap-1"
                style={{
                  left: `${cursor[a].x}%`,
                  top: `${cursor[a].y}%`,
                  transition: `left ${cursor[a].ms}ms cubic-bezier(.45,.05,.25,1), top ${cursor[a].ms}ms cubic-bezier(.45,.05,.25,1)`,
                }}
              >
                <MousePointer2 size={20} strokeWidth={1.5} className="fill-paper text-ink" />
                <span
                  className={cn(
                    "mono mt-4 rounded-sm px-2 py-0.5 text-label",
                    cursor[a].busy ? "bg-paper text-ink" : "bg-ink-3 text-paper",
                  )}
                >
                  {a}
                </span>
              </div>
            ))}

            {stage === "gate" ? (
              <div className="absolute inset-0 z-20 grid place-items-center bg-ink/60">
                <div className="flex flex-col items-center gap-3 rounded-lg bg-ink-2 p-6">
                  <p className="font-display text-xl">Nothing ships without a yes.</p>
                  <button
                    type="button"
                    autoFocus
                    onClick={() => gate.current?.()}
                    className="rounded-md bg-lime px-4 py-2 text-ink"
                  >
                    Approve and ship
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* What each agent is doing, as text (the real content for screen readers). */}
        <ol aria-live="polite" className="flex flex-col gap-2 text-sm">
          {log.map((l, i) => (
            <li key={i}>
              <span className="mono text-label text-dim">{l.who}</span> {l.what}
            </li>
          ))}
          {checks.map((c) => (
            <li key={c} className="text-dim">
              ✓ {c}
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}

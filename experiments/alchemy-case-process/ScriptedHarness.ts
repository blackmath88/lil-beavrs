/**
 * A deterministic harness for offline proofs. NO LANGUAGE MODEL RUNS HERE.
 *
 * Alchemy runs a process's sessions on a harness Layer (`AI.Harness`); Pi and
 * OpenCode are the shipped ones (separate packages, not installed here), and
 * the docs say to "provide a harness of your own" where none fits
 * (skills/alchemy-ai/references/running.md). This is one: built with the
 * package's `makeHarness`, it receives exactly what the framework compiles
 * from a process's prose — the rendered instructions and the granted tools —
 * and runs tool calls with `callTool`, which decodes arguments with the tool's
 * `parameters` and encodes results with its `success`/`failure`, "the way
 * every harness does" (src/Tool.ts). The decision of *which* tool to call
 * with *which* arguments is a scripted function standing in for the model.
 *
 * `makeHarness`, `memoryValues` and `callTool` are exported from the
 * `@alchemy.run/ai/Harness` and `@alchemy.run/ai/Tool` subpaths of beta.88 but
 * marked `@internal`: they may change without notice.
 */
import * as AI from "@alchemy.run/ai";
import { makeHarness, memoryValues, type Engine, type EngineSession } from "@alchemy.run/ai/Harness";
import { callTool, type ToolHandler, type ToolSpec } from "@alchemy.run/ai/Tool";
import type { RuntimeContext } from "alchemy/RuntimeContext";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Stream from "effect/Stream";

/** What one scripted tool call gave back, as the model would read it. */
export interface ToolOutcome {
  readonly text: string;
  readonly structured?: unknown;
  readonly isError: boolean;
}

/** One message a scripted session is answering, with only the tools its process was granted. */
export interface ScriptedTurn {
  readonly session: string;
  readonly text: string;
  readonly instructions: string;
  readonly tools: ReadonlyArray<string>;
  readonly call: (name: string, input: unknown) => Effect.Effect<ToolOutcome, never, RuntimeContext>;
}

/** Stands in for the model: decides tool calls and the reply. */
export type Script = (turn: ScriptedTurn) => Effect.Effect<string, never, RuntimeContext>;

/** What the harness was given, for assertions. */
export interface Observed {
  readonly sessions: Array<{ name: string; instructions: string; tools: ReadonlyArray<string> }>;
}

type Item = AI.SessionItem;
type Resolved = { readonly spec: ToolSpec; readonly handler: ToolHandler<ToolSpec> };

const toolNameOf = (tool: unknown): string => (tool as { toolName: string }).toolName;

export const ScriptedHarness = (script: Script, observed: Observed = { sessions: [] }) =>
  makeHarness<never>("scripted", ({ tools }) =>
    Effect.gen(function* () {
      // Find each granted tool's implementation where the process was built.
      const resolved = new Map<unknown, Resolved>();
      for (const tool of tools) {
        if (AI.isTool(tool)) {
          const t = tool as unknown as {
            [k: string]: unknown;
            spec: ToolSpec;
            impl?: Effect.Effect<ToolHandler<ToolSpec>>;
            handler?: ToolHandler<ToolSpec>;
          };
          const handler =
            t.handler ??
            (t.impl !== undefined
              ? yield* t.impl
              : ((yield* Effect.service(tool as never)) as ToolHandler<ToolSpec>));
          resolved.set(tool, { spec: t.spec, handler });
        }
        // Tool tags and coding tools are not used by this experiment.
      }

      const sessions = new Map<string, { items: Array<{ seq: number; item: Item }>; seen: Set<string> }>();
      let calls = 0;

      const session = (name: string, options: { instructions: string; tools: ReadonlyArray<unknown> }): EngineSession => {
        const granted = new Map(options.tools.filter((t) => resolved.has(t)).map((t) => [toolNameOf(t), resolved.get(t)!]));
        const state = () => {
          let s = sessions.get(name);
          if (s === undefined) {
            sessions.set(name, (s = { items: [], seen: new Set() }));
            observed.sessions.push({ name, instructions: options.instructions, tools: [...granted.keys()] });
          }
          return s;
        };
        const store = (item: Item) => {
          const s = state();
          s.items.push({ seq: s.items.length + 1, item });
        };
        const call = (toolName: string, input: unknown) =>
          Effect.gen(function* () {
            const callId = `call-${++calls}`;
            store({ type: "assistant", text: "", toolCalls: [{ id: callId, name: toolName, input }] });
            const tool = granted.get(toolName);
            const outcome: ToolOutcome =
              tool === undefined
                ? { text: `No tool named ${toolName} is available to this session.`, isError: true }
                : yield* callTool(tool.spec, tool.handler, input).pipe(
                    Effect.provideService(AI.ToolCall, { conversationId: name, callId }),
                    // Arguments that do not decode, and defects, die: a harness reports them as an error result.
                    Effect.exit,
                    Effect.map((exit): ToolOutcome =>
                      Exit.isSuccess(exit)
                        ? exit.value
                        : { text: `Tool call failed: ${Cause.pretty(exit.cause).split("\n")[0]}`, isError: true },
                    ),
                  ) as Effect.Effect<ToolOutcome, never, RuntimeContext>;
            store({ type: "tool", callId, name: toolName, output: outcome.text, isError: outcome.isError });
            return outcome;
          });
        const turn = (text: string, requestId: string | undefined) =>
          Effect.gen(function* () {
            const s = state();
            if (requestId !== undefined && s.seen.has(requestId)) return "";
            if (requestId !== undefined) s.seen.add(requestId);
            store({ type: "user", text });
            const reply = yield* script({
              session: name,
              text,
              instructions: options.instructions,
              tools: [...granted.keys()],
              call,
            });
            store({ type: "assistant", text: reply, toolCalls: [] });
            return reply;
          });
        const page = (after = 0, take = 50) => {
          const items = state().items.filter((e) => e.seq > after).slice(0, take);
          return { items };
        };
        return {
          exists: Effect.sync(() => sessions.has(name)),
          open: () => Effect.sync(() => (state(), name)),
          send: (text, o) => Effect.asVoid(turn(text, o?.requestId)),
          steer: (text, o) => Effect.asVoid(turn(text, o?.requestId)),
          withdraw: () => Effect.void,
          prompt: (text, o) => Effect.map(turn(text, o?.requestId), (reply) => ({ text: reply })),
          interrupt: Effect.void,
          events: (o) =>
            Stream.fromIterable<AI.SessionEvent>([
              { type: "status", status: "idle", queued: [] },
              ...page(o?.after, Number.MAX_SAFE_INTEGER).items.map((e) => ({ type: "item" as const, ...e })),
            ]),
          history: (o) => Effect.sync(() => page(o?.after, o?.take)),
        };
      };

      return {
        session,
        values: memoryValues(),
        toolName: toolNameOf,
      } satisfies Engine;
    }),
  );

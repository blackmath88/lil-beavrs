// Resolve the parent project's bare `effect` imports to the exact version its
// lockfile pins (effect 4.1.4, installed here under the npm alias
// `effect-parent`). Only modules inside ../../bounty-suite are redirected; the
// experiment's own code and Alchemy keep effect 4.2.0. The parent checkout,
// package.json and lockfile are not modified.
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const parentRoot = new URL("../../bounty-suite/", import.meta.url).href;
const here = pathToFileURL(new URL("./package.json", import.meta.url).pathname).href;

registerHooks({
  resolve(specifier, context, next) {
    if (
      context.parentURL?.startsWith(parentRoot) &&
      (specifier === "effect" || specifier.startsWith("effect/"))
    ) {
      return next(specifier.replace(/^effect/, "effect-parent"), { ...context, parentURL: here });
    }
    return next(specifier, context);
  },
});

import { Runtime } from "foldkit";
import { Schema } from "effect";

export const sections = [
  "Cases",
  "Overview",
  "Institution Explorer",
  "Assets",
  "Evidence",
  "Questions",
  "Plans and decisions",
  "Journal",
  "Reports",
  "Capabilities",
  "Authority",
] as const;
export const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
export function navigation() {
  const Model = Schema.Struct({ expanded: Schema.Boolean });
  type Toggle = { _tag: "Toggle" };
  Runtime.run(
    Runtime.makeElement<typeof Model.Type, Toggle>({
      Model,
      container: document.querySelector("#navigation"),
      init: () => ({ model: { expanded: true } }),
      update: (model) => ({ model: { expanded: !model.expanded } }),
      view: (model, h) =>
        h.nav(
          [h.Id("navigation"), h.AriaLabel("Workspace")],
          [
            h.button(
              [h.Class("nav-group"), h.OnClick({ _tag: "Toggle" })],
              ["Investigation", model.expanded ? " −" : " +"],
            ),
            ...sections
              .filter((s) => model.expanded || s === "Institution Explorer")
              .map((s, i) =>
                h.a(
                  [h.Href("#" + slug(s)), h.Class("nav-link")],
                  [
                    h.span(
                      [h.Class("nav-icon")],
                      [["▦", "◫", "⌘", "◇", "▤", "?", "☷", "≡", "▧", "⊞", "⚿"][i]],
                    ),
                    s,
                  ],
                ),
              ),
          ],
        ),
    }),
  );
}

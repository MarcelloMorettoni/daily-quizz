# Explanations and illustrations

Every question can carry a longer explanation that opens after you answer, and opens automatically when you miss. It has three parts, all optional except `explanation`:

```json
{
  "explanation": "Two to four sentences: why the answer is right and why the most tempting wrong option is wrong.",
  "optionNotes": [
    "One sentence on option A: why it is right or wrong.",
    "One sentence on option B.",
    "One sentence on option C.",
    "One sentence on option D."
  ],
  "figure": { "type": "flow", "caption": "What the picture shows, in one sentence.", "...": "type-specific fields" }
}
```

`optionNotes` has exactly one entry per option, in the same order.

Every `figure` has a `type` and a `caption`. The page draws it, so it matches light and dark mode and looks the same across topics. Pick the type that shows the *mechanism* behind the answer, not a restatement of the question. Keep labels short, from one to about four words; sentences belong in the caption or the notes. Set `"highlight": true` on the one part the answer turns on.

## Types

### `flow`: steps or components joined by labelled arrows

```json
{
  "type": "flow",
  "caption": "kubectl apply goes through the API server, which persists to etcd; controllers react to the change.",
  "nodes": [
    "kubectl",
    { "label": "API server", "note": "authn, authz, admission" },
    { "label": "etcd", "highlight": true },
    "controllers"
  ],
  "edges": ["HTTPS request", "persist", "watch"]
}
```

`nodes` has 2–6 items, each a string or `{label, note?, highlight?}`. `edges` has exactly `nodes.length - 1` arrow labels (use `""` for an unlabelled arrow). The flow reads left to right and turns vertical on narrow screens.

### `stack`: layers, top to bottom

```json
{
  "type": "stack",
  "caption": "QoS class is decided by how requests and limits are set on every container.",
  "layers": [
    { "label": "Guaranteed", "note": "requests = limits for CPU and memory" },
    { "label": "Burstable", "note": "some requests set", "highlight": true },
    { "label": "BestEffort", "note": "no requests or limits" }
  ]
}
```

### `compare`: a small table

```json
{
  "type": "compare",
  "caption": "Only a headless Service skips the virtual IP.",
  "columns": ["", "ClusterIP", "Headless"],
  "rows": [
    ["Virtual IP", "yes", "no"],
    ["DNS returns", "one service IP", "every pod IP"]
  ],
  "highlight": 2
}
```

`columns[0]` is the heading of the row-label column (may be `""`). Each row has `columns.length` cells. `highlight` is a column index.

### `bars`: compare a few quantities

```json
{
  "type": "bars",
  "caption": "Header bytes per packet.",
  "unit": "B",
  "items": [
    { "label": "InfiniBand", "value": 26 },
    { "label": "RoCEv2", "value": 62, "highlight": true }
  ]
}
```

2–8 items, non-negative values.

### `plot`: curves on x/y axes

```json
{
  "type": "plot",
  "caption": "An RC circuit reaches 63% of its final voltage after one time constant.",
  "xLabel": "time (τ)",
  "yLabel": "Vc / Vs",
  "series": [
    { "label": "charging", "points": [[0,0],[0.5,0.39],[1,0.63],[2,0.86],[3,0.95],[4,0.98],[5,0.99]], "highlight": true }
  ],
  "markers": [ { "x": 1, "y": 0.63, "label": "63% at 1τ" } ]
}
```

1–3 series with 5–40 points each, x increasing. Up to 3 markers. Use enough points that curves look smooth.

### `formula`: a worked calculation

```json
{
  "type": "formula",
  "caption": "Three-phase power uses line values and √3.",
  "lines": ["P = √3 · V_L · I_L · cos φ", "= 1.732 × 400 V × 10 A × 0.8", "≈ 5.54 kW"]
}
```

2–6 lines, plain text and Unicode (·, ×, √, Ω, µ, φ, τ). The last line is shown as the result.

### `code`: a snippet, with lines to highlight

```json
{
  "type": "code",
  "caption": "The toleration matches the node's taint, so the pod may schedule there.",
  "language": "yaml",
  "text": "tolerations:\n- key: gpu\n  operator: Exists\n  effect: NoSchedule",
  "highlightLines": [2, 3]
}
```

At most 20 lines. `highlightLines` is 1-based.

### `svg`: a hand-drawn diagram, for circuits and schematics only

```json
{
  "type": "svg",
  "caption": "Two 10 Ω resistors in parallel across 10 V.",
  "svg": "<svg viewBox=\"0 0 320 160\" xmlns=\"http://www.w3.org/2000/svg\">...</svg>"
}
```

Use it only when no other type can show the thing, which mostly means circuits. Rules:
- Include a `viewBox`. Make it 240–480 units wide so that 13-unit text stays readable.
- Draw with `stroke="currentColor"` and `fill="none"`. Text uses `fill="currentColor"` and `font-size="13"`.
- Add `class="hl"` to the one element that matters; the page colours it.
- No `<script>`, `<style>`, `<foreignObject>`, `<image>`, links, event attributes or external references. The page strips them anyway.
- Standard symbols: a resistor as a zigzag, a capacitor as two parallel plates, a source as a circle, ground as three shrinking lines.

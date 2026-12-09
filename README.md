# daily-quizz

Just for me to keep testing my mind: one multiple-choice question a day, from a topic I pick, with an illustrated explanation when I miss.

Starting topics, 50 questions each:

- Kubernetes
- Electrical Engineering
- MLOps

## How it works

- It's a static site (`index.html`, `app.js`, `figures.js`, `style.css`) with no build step and no dependencies.
- **Today's question** is the same for everyone on a given day. Each topic follows its own fixed shuffle, so it goes through every question before any repeats. Adding questions to a topic changes that order.
- After you answer, a short explanation appears. **Full explanation** adds an illustration and a note on every option, and opens automatically when you miss.
- **Missed questions** lists every question whose latest answer was wrong, so you can reopen its explanation later.
- **Another question** picks a random question from the same topic that you haven't answered yet.
- Your streak, score and answered questions are kept in your browser's `localStorage`. Nothing is sent anywhere.
- You can link to a topic directly with `?topic=<slug>`, for example `?topic=kubernetes`.
- Keyboard: `1`–`4` or `A`–`D` to answer, `N` for another question, `E` to open or close the full explanation.

## Run it locally

The page loads JSON with `fetch`, so open it through a web server rather than as a file:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Publish with GitHub Pages

In the repo go to **Settings → Pages**. Under **Build and deployment**, set the source to **Deploy from a branch**, then choose `main` and `/ (root)`. The site will then be at `https://marcellomorettoni.github.io/daily-quizz/`.

## Question format

Each topic is one file in `topics/`:

```json
{
  "slug": "kubernetes",
  "title": "Kubernetes",
  "description": "What the set covers.",
  "questions": [
    {
      "id": "kubernetes-001",
      "question": "Which component stores the cluster's desired state?",
      "options": ["kubelet", "etcd", "kube-proxy", "CoreDNS"],
      "answer": 1,
      "explanation": "Every object the API server accepts is persisted in etcd...",
      "optionNotes": [
        "The kubelet runs pods on one node; it stores nothing cluster-wide.",
        "etcd is the cluster's key-value store and source of truth.",
        "kube-proxy programs Service routing on each node.",
        "CoreDNS answers DNS queries for Services and pods."
      ],
      "figure": {
        "type": "flow",
        "caption": "Every write goes through the API server into etcd; everything else watches it.",
        "nodes": ["kubectl", "API server", { "label": "etcd", "highlight": true }],
        "edges": ["request", "persist"]
      },
      "difficulty": "easy",
      "tags": ["architecture"]
    }
  ]
}
```

| Field | Rules |
|---|---|
| `id` | Unique, starts with the topic slug, e.g. `kubernetes-051`. Never reuse or renumber an id: progress is stored by id. |
| `options` | 2–6 options (4 is the norm), no duplicates. |
| `answer` | **0-based** index of the correct option. |
| `explanation` | Why the answer is right and why the most tempting wrong option is wrong. |
| `optionNotes` | One sentence per option, in order: why it is right or wrong (optional). |
| `figure` | An illustration: `flow`, `stack`, `compare`, `bars`, `plot`, `formula`, `code` or `svg`. See [FIGURES.md](FIGURES.md) (optional). |
| `difficulty` | `easy`, `medium` or `hard` (optional). |
| `tags` | Short lowercase words (optional). |

## Add a topic

1. Create `topics/<slug>.json` in the format above.
2. Add it to `topics/index.json`:
   ```json
   { "slug": "networking", "title": "Networking", "file": "networking.json" }
   ```
3. Run the checks:
   ```sh
   node scripts/validate.mjs
   ```

The same check runs in GitHub Actions on every push and pull request that touches `topics/`. It fails on broken JSON, duplicate ids, out-of-range answers, missing explanations and malformed figures. It warns when correct answers bunch up on one letter.

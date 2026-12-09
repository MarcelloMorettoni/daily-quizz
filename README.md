# daily-quizz

Just for me to keep testing my mind: as many multiple-choice questions as I want from the topics I pick, shuffled, with an optional timer and an illustrated explanation when I miss. Works in the browser and as an Android app, for studying on the bus.

Starting topics, 50 questions each:

- Kubernetes
- Electrical Engineering
- MLOps

## How it works

- Pick one or more topics. Their questions are shuffled together, and so are the options of each question.
- Choose how many to do: 10, 20, 50, or no limit (every question in the chosen topics). End a session whenever you like with ✕.
- **Timer:** off by default. Turn it on and set the seconds per question (5–600, or a preset). When time runs out, the question counts as missed. The timer pauses while the app is in the background.
- **New questions first** puts questions you have never answered at the front, then the ones you missed, then the rest.
- **Only questions I missed** builds a session from questions whose latest answer was wrong.
- After each answer you get a short explanation. **Full explanation** adds an illustration and a note on every option, and opens automatically when you miss.
- The results screen shows your score, a per-topic breakdown, and the questions you missed. Tap one to review it, or retry them all.
- **My progress** shows, for each topic, how many questions you've seen and how many you got right on your latest try.
- Questions are fetched from this GitHub repo every time the app opens, so new topics and questions show up without updating the app. The last download is saved on the device, so it works offline.
- Progress and settings stay on the device, in `localStorage`. Nothing is sent anywhere.

## Android app

`android/` is a small native app that shows the same page in a WebView. Its extras:

- It loads questions from `raw.githubusercontent.com`, so pushing a change to `topics/` updates the app.
- It includes a built-in copy of the questions, made when the app is built, for a first launch with no connection.
- The back button goes question → results → settings, and then exits.
- The screen stays on during a session.

Build it with JDK 17+ and the Android SDK (platform 35):

```sh
cd android
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleRelease   # app/build/outputs/apk/release/app-release.apk
```

To sign the release, create `android/signing.properties` (it's git-ignored) with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Without that file you get an unsigned release APK; use `./gradlew assembleDebug` for a debug-signed one. Android only installs an update over an existing app if it's signed with the same key.

## Run the web version locally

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

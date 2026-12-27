# Neural Fortune Cookie

A tiny offline AI-style fortune generator. It mixes a selected mood with playful local phrase banks to produce absurdly specific predictions.

## Run

Open `index.html` in any modern browser. No build step, server, network connection, or API key is required.

## Features

- Responsive form with name, mood, and optional question
- Four recent fortunes kept in memory. Select one to recall its question, mood and meter without replacing the draft in the form.
- Each mood has four predictions and five endings. Each batch of 20 draws for a mood uses every pairing once, even when you switch moods. Recalling a result does not consume a draw.
- **Clear results** removes the displayed answer, question, meter and history, resets the draws and keeps your form draft. **Reset form and results** also clears the draft. Neither button changes the system clipboard.
- Copy-to-clipboard action when supported by the browser
- Keyboard-friendly controls and live result announcements

## Check

Run `npm run check` and `npm test`. The suite includes 2,000 interleaved draws. Set `CHROME_BIN` to a Chrome or Chromium executable for the same browser checks used on Linux GitHub Actions. The checks simulate clipboard access being allowed, delayed and denied, without writing to the system clipboard.

## License

MIT. See `LICENSE`.

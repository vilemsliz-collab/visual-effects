# Visual effects

A growing list of effects, each in its own small folder. One row = one effect: number, name, technique. Click a row to run it.

```
npm install
npm run dev      # http://localhost:3010
npm run check    # needs the page running; opens every effect
```

## Add an effect

1. Make a folder `effects/<name>/`. It appears in the list by itself.
2. `meta.ts`: number (next free one, never reused), name, technique, hint.
3. `index.ts`: `export default` a function that fills the given element and returns a function that removes everything.
4. `notes.md`: how it behaves, how it is made, the values, what to watch out for.
5. Run `npm run check`.

To add a column, add a field to `Meta` in `src/types.ts` and a cell in `src/main.ts`.

## Rules

- Plain TypeScript, three.js only when WebGL needs it. No framework, so it drops into any site.
- Every movement can be interrupted at any moment and carries on from its place and speed.
- Works with reduced motion. Cleans up after itself.
- Pictures in demos are random placeholders.

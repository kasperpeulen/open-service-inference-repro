# Open Service TypeScript Inference Repro

Tiny TypeScript project for testing inline open-service authoring inference.

The interesting bit is in [`src/index.ts`](./src/index.ts). The example keeps
inline query and command objects, avoids per-operation helpers, and still infers
callback input types from each operation's own `input` schema.

```ts
const service = defineService({
  initialState: {} as PreloadedValueState,
  queries: {
    getPreloadedValue: {
      input: entryInputSchema,
      output: nullableStringSchema,
      handler: (input, ctx) => ctx.self.state[input.entryId] ?? null,
    },
  },
  commands: {
    preloadValue: {
      input: entryInputSchema,
      output: voidSchema,
      handler: async (input, ctx) => {
        ctx.self.setState((draft) => {
          draft[input.entryId] = "preloaded";
        });
      },
    },
  },
});
```

## TypeScript Version

This project pins TypeScript to `5.9.3`.

## Check

```sh
npm ci
npm run typecheck
```

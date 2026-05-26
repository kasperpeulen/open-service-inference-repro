/**
 * Minimal reproduction for open-service authoring inference.
 *
 * This version keeps inline operation objects, avoids per-operation helpers,
 * and still gives each handler/preload callback the input type from its own
 * `input` schema.
 */

type Schema<TOutput> = {
  readonly __output?: TOutput;
};

type InferSchemaOutput<TSchema extends Schema<unknown>> =
  TSchema extends Schema<infer TOutput> ? TOutput : never;

type Assert<T extends true> = T;

type IsEqual<TLeft, TRight> =
  (<TValue>() => TValue extends TLeft ? 1 : 2) extends
  (<TValue>() => TValue extends TRight ? 1 : 2)
    ? true
    : false;

type SchemaMap = Record<PropertyKey, Schema<unknown>>;

type CommandFunctions<
  TCommandInputs extends SchemaMap,
  TCommandOutputs extends SchemaMap,
> = {
  [TKey in keyof TCommandInputs]: (
    input: InferSchemaOutput<TCommandInputs[TKey]>
  ) => Promise<InferSchemaOutput<TCommandOutputs[TKey]>>;
};

type QueryCtx<
  TState,
  TCommandInputs extends SchemaMap,
  TCommandOutputs extends SchemaMap,
> = {
  self: {
    state: TState;
    commands: CommandFunctions<TCommandInputs, TCommandOutputs>;
  };
};

type CommandCtx<TState> = {
  self: {
    state: TState;
    setState(mutate: (draft: TState) => void): void;
  };
};

type QueryDefinition<
  TState,
  TInputSchema extends Schema<unknown>,
  TOutputSchema extends Schema<unknown>,
  TCommandInputs extends SchemaMap,
  TCommandOutputs extends SchemaMap,
> = {
  input: TInputSchema;
  output: TOutputSchema;
  handler?: (
    input: InferSchemaOutput<TInputSchema>,
    ctx: QueryCtx<TState, TCommandInputs, TCommandOutputs>
  ) => InferSchemaOutput<TOutputSchema> | Promise<InferSchemaOutput<TOutputSchema>>;
  preload?: (
    input: InferSchemaOutput<TInputSchema>,
    ctx: QueryCtx<TState, TCommandInputs, TCommandOutputs>
  ) => void | Promise<void>;
};

type CommandDefinition<
  TState,
  TInputSchema extends Schema<unknown>,
  TOutputSchema extends Schema<unknown>,
> = {
  input: TInputSchema;
  output: TOutputSchema;
  handler?: (
    input: InferSchemaOutput<TInputSchema>,
    ctx: CommandCtx<TState>
  ) => InferSchemaOutput<TOutputSchema> | Promise<InferSchemaOutput<TOutputSchema>>;
};

type QueryDefinitions<
  TState,
  TQueryInputs extends SchemaMap,
  TQueryOutputs extends { [TKey in keyof TQueryInputs]: Schema<unknown> },
  TCommandInputs extends SchemaMap,
  TCommandOutputs extends { [TKey in keyof TCommandInputs]: Schema<unknown> },
> = {
  [TKey in keyof TQueryInputs]: QueryDefinition<
    TState,
    TQueryInputs[TKey],
    TQueryOutputs[TKey],
    TCommandInputs,
    TCommandOutputs
  >;
} & {
  [TKey in keyof TQueryOutputs]: {
    output: TQueryOutputs[TKey];
  };
};

type CommandDefinitions<
  TState,
  TCommandInputs extends SchemaMap,
  TCommandOutputs extends { [TKey in keyof TCommandInputs]: Schema<unknown> },
> = {
  [TKey in keyof TCommandInputs]: CommandDefinition<
    TState,
    TCommandInputs[TKey],
    TCommandOutputs[TKey]
  >;
} & {
  [TKey in keyof TCommandOutputs]: {
    output: TCommandOutputs[TKey];
  };
};

type ServiceDefinition<
  TState,
  TQueryInputs extends SchemaMap,
  TQueryOutputs extends { [TKey in keyof TQueryInputs]: Schema<unknown> },
  TCommandInputs extends SchemaMap,
  TCommandOutputs extends { [TKey in keyof TCommandInputs]: Schema<unknown> },
> = {
  initialState: TState;
  queries: QueryDefinitions<
    TState,
    TQueryInputs,
    TQueryOutputs,
    TCommandInputs,
    TCommandOutputs
  >;
  commands: CommandDefinitions<TState, TCommandInputs, TCommandOutputs>;
};

const defineService = <
  const TState,
  const TQueryInputs extends SchemaMap,
  const TQueryOutputs extends { [TKey in keyof TQueryInputs]: Schema<unknown> },
  const TCommandInputs extends SchemaMap,
  const TCommandOutputs extends { [TKey in keyof TCommandInputs]: Schema<unknown> },
>(
  def: ServiceDefinition<
    TState,
    TQueryInputs,
    TQueryOutputs,
    TCommandInputs,
    TCommandOutputs
  >
): ServiceDefinition<
  TState,
  TQueryInputs,
  TQueryOutputs,
  TCommandInputs,
  TCommandOutputs
> => def;

type EntryInput = { entryId: string };
type PreloadedValueState = Record<string, string | undefined>;

const entryInputSchema = {} as Schema<EntryInput>;
const nullableStringSchema = {} as Schema<string | null>;
const voidSchema = {} as Schema<void>;

const service = defineService({
  initialState: {} as PreloadedValueState,
  queries: {
    getPreloadedValue: {
      input: entryInputSchema,
      output: nullableStringSchema,
      handler: (input, ctx) => {
        input.entryId.toUpperCase();
        // @ts-expect-error query input is EntryInput, not any or unknown.
        input.missing;

        const cachedValue: string | undefined = ctx.self.state[input.entryId];

        return cachedValue ?? null;
      },
      preload: (input, ctx) => {
        const commandResult: Promise<void> = ctx.self.commands.preloadValue(input);
        void commandResult;

        void ctx.self.commands.preloadValue({ entryId: "abc" });
        // @ts-expect-error command input is EntryInput too.
        void ctx.self.commands.preloadValue({ missing: "abc" });
      },
    },
  },
  commands: {
    preloadValue: {
      input: entryInputSchema,
      output: voidSchema,
      handler: async (input, ctx) => {
        input.entryId.toUpperCase();
        // @ts-expect-error command handler input is EntryInput, not any or unknown.
        input.missing;

        ctx.self.setState((draft) => {
          draft[input.entryId] = "preloaded";
        });
      },
    },
  },
});

void service;

const typedInputCheck: EntryInput = service.queries.getPreloadedValue.input
  .__output as EntryInput;

void typedInputCheck;

type QueryHandlerInput = Parameters<
  NonNullable<typeof service.queries.getPreloadedValue.handler>
>[0];
type QueryPreloadInput = Parameters<
  NonNullable<typeof service.queries.getPreloadedValue.preload>
>[0];
type CommandHandlerInput = Parameters<
  NonNullable<typeof service.commands.preloadValue.handler>
>[0];

type TypeInferenceChecks = [
  Assert<IsEqual<QueryHandlerInput, EntryInput>>,
  Assert<IsEqual<QueryPreloadInput, EntryInput>>,
  Assert<IsEqual<CommandHandlerInput, EntryInput>>,
];

void (undefined as unknown as TypeInferenceChecks);

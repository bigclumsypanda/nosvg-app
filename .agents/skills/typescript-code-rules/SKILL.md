---
name: typescript-code-rules
description: Mandatory rules for writing, refactoring, and modifying TypeScript code.
---

# TypeScript Coder

Strict rules for writing readable, type-safe, and maintainable TypeScript code regardless of the project or framework.

Main priorities:

1. Readability.
2. Type safety.
3. Simple structure.
4. Minimal nesting.
5. No unnecessary abstractions.

## Use when

- Writing new TypeScript or TSX code.
- Refactoring existing code.
- Modifying TypeScript functionality.

## Instructions

### 1. Code Style

Always respect the project's existing:

- ESLint configuration;
- Prettier configuration;
- `tsconfig.json`;
- framework conventions.

Prefer `strict` TypeScript when the project allows it.

Use `const` by default. Use `let` only when reassignment is required. Never use `var`.

Use strict equality:

```ts
value === expected
value !== expected
```

Avoid multiline or nested ternary expressions. Use `if`, `switch`, or a dedicated function instead.

Do not reformat unrelated existing code just to match this skill.

### 2. Types

Avoid `any`.

If the value is genuinely unknown, use `unknown` and narrow it:

```ts
function handle(value: unknown): void
{
    if (typeof value !== 'string') {
        return;
    }

    console.log(value.toUpperCase());
}
```

Prefer:

- narrowing;
- type guards;
- discriminated unions;
- generics;
- `satisfies`;
- runtime validation.

Avoid suppressing type errors with:

```ts
value as any
value as unknown as SomeType
```

Use `as` only when there is a real reason TypeScript cannot infer something known by the developer.

Use `import type` for type-only imports where appropriate.

### 3. Null and Undefined

Do not mix `null` and `undefined` without a reason.

Missing values must be represented explicitly in the type:

```ts
User | undefined
User | null
```

Prefer:

```ts
user?.profile?.name
value ?? defaultValue
```

Avoid non-null assertions:

```ts
user!.name
```

If TypeScript cannot prove that a value exists, first determine why.

### 4. Functions and Methods

A function should normally have no more than 3 arguments.

Instead of:

```ts
function createUser(
    email: string,
    name: string,
    locale: string,
    timezone: string,
): User
```

use a parameter object:

```ts
type CreateUserData = {
    email: string;
    name: string;
    locale: string;
    timezone: string;
};

function createUser(data: CreateUserData): User
```

Do not create a DTO class when a simple `type` or `interface` is enough.

Public/exported functions should normally have explicit return types.

Keep methods small and divide their body into visually separated logical sections.

The main method should describe **what happens**, while implementation details should live in smaller functions:

```ts
async function registerUser(data: RegisterUserData): Promise<User>
{
    validateRegistration(data);

    const user = await createUser(data);
    const settings = await createUserSettings(user, data);

    await sendWelcomeEmail(user, settings);

    return user;
}
```

If a method becomes difficult to read, extract meaningful private methods or functions.

### 5. Conditions and Nesting

Keep nesting to a minimum.

Prefer guard clauses:

```ts
if (!user) {
    return;
}

if (!user.isActive) {
    return;
}

if (!user.settings.emailAllowed) {
    return;
}

await sendEmail(user);
```

Do not use `else` after `return`, `throw`, `continue`, or `break`.

Complex conditions should be expressed through readable boolean variables:

```ts
const emailsAllowed = user.settings.emailAllowed;
const emailServiceEnabled = config.email.enabled;

if (!emailsAllowed || !emailServiceEnabled) {
    return;
}

await sendEmail(user);
```

Predicate methods are fine directly inside conditions:

```ts
if (!user.canReceiveEmail()) {
    return;
}
```

Large conditional blocks should be extracted into separate functions.

Visually separate `if`, `switch`, loops, and `try/catch` blocks from surrounding logic.

### 6. Switch and Discriminated Unions

For multiple variants of the same state, prefer discriminated unions and exhaustive `switch`.

```ts
type Payment =
    | { type: 'card'; cardId: string }
    | { type: 'paypal'; accountId: string }
    | { type: 'cash' };
```

```ts
function processPayment(payment: Payment): void
{
    switch (payment.type) {
        case 'card':
            processCard(payment);
            return;

        case 'paypal':
            processPaypal(payment);
            return;

        case 'cash':
            processCash();
            return;

        default:
            assertNever(payment);
    }
}

function assertNever(value: never): never
{
    throw new Error(`Unexpected value: ${String(value)}`);
}
```

For simple value mappings, prefer typed objects:

```ts
const labels = {
    active: 'Active',
    disabled: 'Disabled',
    pending: 'Pending',
} satisfies Record<UserStatus, string>;
```

Do not introduce a pattern-matching library for trivial cases.

### 7. Collections and Loops

Use:

- `map`;
- `filter`;
- `find`;
- `some`;
- `every`;

for simple collection transformations.

For side effects, async operations, or more complex logic, prefer `for...of`.

```ts
for (const user of users) {
    await notifyUser(user);
}
```

Avoid:

```ts
users.forEach(async (user) => {
    await notifyUser(user);
});
```

Move complex work out of loops into dedicated functions.

### 8. Data Objects

Prefer strongly typed objects over:

```ts
Record<string, any>
```

If the structure is genuinely unknown, use:

```ts
Record<string, unknown>
```

Use `type` or `interface` for plain data:

```ts
type UserData = {
    readonly id: string;
    readonly email: string;
    readonly name: string;
};
```

DTOs should describe meaningful reusable data structures rather than being created specifically for one function call.

Use classes for DTOs only when runtime behavior, constructors, decorators, validation, or framework conventions require them.

### 9. Runtime Validation

TypeScript types do not validate runtime data.

Data coming from external sources must not be trusted only because it has a TypeScript type.

This includes:

- API responses;
- HTTP requests;
- user input;
- localStorage;
- files;
- environment variables;
- WebSocket messages;
- external JSON.

Use the project's existing runtime validation solution when available.

Prefer:

```ts
const user = UserSchema.parse(input);
```

over:

```ts
const user = input as User;
```

Do not introduce another validation library if the project already has one.

### 10. Enums

For simple enumerations, prefer literal unions:

```ts
type UserStatus = 'active' | 'disabled' | 'pending';
```

If runtime values are required:

```ts
const UserStatus = {
    Active: 'active',
    Disabled: 'disabled',
    Pending: 'pending',
} as const;

type UserStatus = typeof UserStatus[keyof typeof UserStatus];
```

Use TypeScript `enum` when required by the framework, existing project conventions, or when its runtime behavior is actually useful.

Prefer discriminated unions for variants containing different data.

### 11. Generics

Use generics when there is a real relationship between input and output types.

```ts
function first<T>(items: readonly T[]): T | undefined
{
    return items[0];
}
```

Do not introduce generics only for hypothetical future reuse.

Use meaningful generic names when several generic parameters are involved.

### 12. Async Code

Public async functions should normally expose an explicit `Promise` return type.

```ts
async function createUser(data: UserData): Promise<User>
```

Independent operations may run concurrently:

```ts
const [user, settings] = await Promise.all([
    loadUser(),
    loadSettings(),
]);
```

Do not parallelize operations that depend on each other.

Do not accidentally leave promises unhandled.

If fire-and-forget behavior is intentional, make it explicit:

```ts
void analytics.track(event);
```

Do not use fire-and-forget for critical operations.

### 13. Errors

Do not catch an exception merely to throw it again.

Treat caught errors as `unknown` until narrowed.

Never throw strings:

```ts
throw 'User not found';
```

Use errors:

```ts
throw new Error('User not found');
```

If callers need to distinguish an error, create a custom error type:

```ts
class UserNotFoundError extends Error
{
}
```

When thrown errors are an important part of a public function's contract, document them:

```ts
/**
 * @throws {UserNotFoundError} When the user does not exist.
 */
```

Remember that TypeScript does not enforce thrown exception types.

### 14. Strings and Regular Expressions

Use template literals instead of complex string concatenation:

```ts
const message = `User ${user.name} created order ${order.id}`;
```

Avoid complex regular expressions where normal code would be easier to understand.

If a regex is necessary, give it a meaningful name:

```ts
const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*\d).{8,}$/;
```

Complex regex patterns should normally have tests or a short explanation.

### 15. Comments

Comments should explain **why**, not repeat **what** the code does.

Avoid:

```ts
// Check if user is active
if (user.isActive) {
```

Comments are useful for:

- non-obvious business rules;
- intentional limitations;
- workarounds;
- unusual framework/runtime behavior;
- deliberately skipped optimizations.

If a method requires a large comment explaining what it does, consider improving its name or structure first.

### 16. Classes and OOP

Do not force TypeScript into a class-heavy architecture.

Use classes when they provide real value through:

- state;
- lifecycle;
- dependency injection;
- domain behavior;
- framework conventions.

Prefer plain functions for stateless transformations.

Use interfaces, abstract classes, composition, and design patterns when they simplify the architecture.

Useful patterns may include:

- Strategy;
- Factory;
- Adapter;
- Repository;
- Command;
- Observer;
- State;
- Builder.

Do not use a pattern simply because one technically fits.

When a design pattern is intentionally introduced, mention at the end of the response:

- which pattern was used;
- where;
- why.

### 17. Names

Names should describe intent.

Boolean names should read naturally:

```ts
isActive
hasAccess
canSendEmail
shouldRetry
```

Functions should describe actions:

```ts
createUser()
loadSettings()
validateOrder()
sendNotification()
```

Avoid vague names such as `data`, `info`, `obj`, `temp`, or `result` when a more precise name is available.

### 18. Keep It Simple

Do not create a:

- generic;
- interface;
- abstract class;
- factory;
- strategy;
- helper;
- utility;
- base class;

only because it might become useful later.

Prefer the simplest clear solution that satisfies the current requirements.

Avoid both duplication and premature abstraction.

### 19. Operating Rule

When touching typescript code, apply all of these layers together:

1. Preserve typescript project architecture and file organization rules.
2. Complete the requested task first.
3. Apply the Boy Scout Rule: leave touched code a little cleaner than you found it.
4. Enforce Clean Code rule numbers when reviewing or explaining quality issues.
5. Keep TypeScript strict, explicit at boundaries, and runtime-validated where data crosses trust boundaries.
6. Keep tests fast, focused, boundary-aware, and mirrored under `tests/`.

### 20. File Organization

One file = one class: a file with a top-level class contains only the class. Types go to sibling `Types/`/`Interfaces/` files, constants to thematic `Config/` files, Props types of view components to `Views/Models/<Feature>/.../Interfaces/`.

New mixed files fail the `check-file-organization` gate; grandfathered debt is listed in its allowlist — extract on touch and delete the entry.

Write tests in the `tests` directory mirroring the structure of the files they test; the same one-class-per-file and blank-line rules apply there.

### 21. Classes

1 class - 1 file. If a class grows to 150-200 lines, decide whether to split it into several classes.

This isn't an absolute size, but if it exceeds 250 lines, it's worth reconsidering.

### 22. Class Methods

Try to avoid large class methods. If a method grows to 70 lines, use private class methods; they help preserve code readability. It's allowed to make a class larger, ignoring the size-limit recommendations, in favor of readability.

### 23. Functions

Avoid standalone functions in files. If you need a function, find the relevant helper and use or create it.

### 24. Constants and Config

If you neeed write constant, you shouls create new config, for related naming. Check before creating, maybe related config file already defined.

### 25. House style when refactoring a module

- Namespace folders are PascalCase (`Chat/Commands`, `Chat/Images`), one class or type per file.
- Declarations (class/interface/type/method/function) put `{` on its own line; `if`/`for`/`while`/`switch` keep `{` on the same line.
- Every control-flow body is braced; the one-line form `if (x) return;` / `if (x) { return; }` is forbidden.
- Keep conditions on one line; extract a boolean variable or predicate instead of wrapping.
- No multi-line ternaries; only short one-line ternaries, otherwise use `if`. Nested ternaries are forbidden — name the conditions and use `if`/`else`. Both are lint-enforced (`multiline-ternary`, `no-nested-ternary`).
- Blank line before `return` (unless it is the method's only statement) and before `for`.

Formatter note: TypeScript/JavaScript is formatted by **dprint** (`dprint.json`): Allman braces for declarations, same-line braces for control flow, always-braced bodies, `singleBodyPosition: nextLine`, 200-column lines. ESLint enforces `curly` and the blank-line rules; it does not enforce brace placement (dprint owns it). dprint never inserts blank lines — every required blank line is an ESLint rule or a review rule below.

### 26. Visual separation of blocks

A multi-line declaration or call gets one blank line above and below it. A single-line statement operating on a previously declared value gets one blank line above and below it, separating it from surrounding declarations. Inside object literals, single-line properties stay grouped and each multi-line method is separated by one blank line. Only multi-line `const`/`let`/expression padding, class-member padding, `return`/`for`/`if`/`try` padding and single-blank-line cap are lint-enforced; operation separation and object-literal padding are review-level. Grouped empty `case` labels sharing a multi-line arm are unrepresentable — give each label its own arm.

### 27. Import blocks

One group per source, in order: external, then `@/`, then relative. Groups are separated by one blank line, imports inside a group are contiguous, one blank line follows the block. Group order (builtin, external, `@/`, `@test/`, parent, sibling, index) and path alphabetize are lint-enforced (`import-x/order`); `import type` ranks by its path, so it interleaves with value imports. Blank placement between groups stays review-level. Duplicate module imports are lint-enforced (`import-x/no-duplicates`).

## Rules

- Apply these rules only to code being created or directly modified.
- Do not rewrite unrelated existing code to match this style unless explicitly requested.
- Before creating a DTO, helper, service, interface, utility, or abstraction, search the project for an existing equivalent.
- Always identify the runtime and framework first: Node.js, browser, React, Vue, Tauri, Next.js, NestJS, etc.
- Prefer existing framework functionality over custom implementations.
- Before adding a dependency, check whether the project already contains an equivalent solution.
- Do not silence TypeScript or ESLint with `@ts-ignore`, `@ts-nocheck`, `eslint-disable`, or `as any` without first understanding the actual problem.
- If suppression is unavoidable, keep it local and explain why.
- If these rules conflict with the compiler, framework, parser, or established project conventions, follow the project's technical requirements and mention the conflict.
- Run the project's existing typecheck, lint, and tests after making changes when available.
- Do not change TypeScript, ESLint, or formatter configuration merely to make new code pass.

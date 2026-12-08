# Styleguide

This document contains a list of standards for code style. Many of these are inforced by eslint.

Standards

- Do not add comments that restate the code. A short doc comment on a component that explains why it exists is fine.
- Use Prettier for formatting. You can use `yarn format` to format according to the rules.
- Do not import React, it is not needed.
- Use types instead of interfaces.
- When defining a component use the following syntax:

```
const App = () => (
...
)

export default
```

- Do not use React.FC
- When writing unit tests, put the test in the same directory as the file being tested.
- Prefer a functional programming style to imperative or oop
- Follow SOLID principles and functional programming best practices.
- Optimize first for human readability and maintainability.
- Write clear, concise code. Prefer small, focused functions and components with single responsibilities.
- Keep the Prisma schema portable between SQLite and Postgres: no raw SQL, no provider-specific types (`@db.*`), no scalar lists, and no `mode: 'insensitive'`. This keeps a hosted version on Postgres or hosted libSQL a small change.

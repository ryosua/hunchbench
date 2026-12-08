# Unit Testing Guide

This document provides guidelines and best practices for writing unit tests for frontend components in this project. Adhering to these standards will help maintain consistency, readability, and effectiveness of our tests.

## Core Principles

- **Co-location:** Test files should be located in the same directory as the component they are testing (e.g., `MyComponent.tsx` and `MyComponent.test.tsx`).
- **Clarity and Readability:** Tests should be easy to understand. Use descriptive names for `describe` and `it` blocks.
- **Isolation:** Each test should be independent and not rely on the state or outcome of other tests.
- **User-Centric:** Focus on testing components from the user's perspective. Interact with the component as a user would (e.g., finding elements by accessible roles, labels, or text rather than implementation details).

## Tools and Libraries

- **Test Runner:** [Vitest](https://vitest.dev/)
- **Testing Library:** [@testing-library/react](https://testing-library.com/docs/react-testing-library/intro/) for rendering components and querying the DOM.
- **User Interactions:** [@testing-library/user-event](https://testing-library.com/docs/user-event/intro) (v14+) for simulating user interactions.
- **GraphQL Mocking:** [@apollo/client/testing](https://www.apollographql.com/docs/react/development-testing/testing/) for mocking GraphQL queries and mutations.

## File Structure and Naming

- Test files must end with `.test.tsx` (e.g., `Button.test.tsx`).
- Place the test file next to the component file it is testing.

```
src/
└── components/
    └── Button/
        ├── Button.tsx
        └── Button.test.tsx
```

## Test Structure

```typescript
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterAll } from 'vitest';
import MyComponent from './MyComponent'; // Component to test

// Mock dependencies (if any)
vi.mock('../AnotherComponent', () => ({
  default: (props) => <div data-testid="mock-another-component">{/* Mock implementation */}</div>,
}));

describe('MyComponent', () => {
  const user = userEvent.setup(); // Setup userEvent once
  const mockOnSubmit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks(); // Clear all mocks before each test
    // Any other common setup for each test
  });

  // afterAll(() => {
  //   // Clean up global mocks if any (e.g., console spies)
  // });

  it('should render correctly with initial props', () => {
    render(<MyComponent title="Test Title" />);
    screen.getByRole('heading', { name: /test title/i });
    // Add more assertions for initial state
  });

  it('should call onSubmit when the form is submitted', async () => {
    render(<MyComponent title="Form Test" onSubmit={mockOnSubmit} />);

    await user.type(screen.getByLabelText(/name/i), 'John Doe');
    await user.click(screen.getByRole('button', { name: /submit/i }));

    expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    expect(mockOnSubmit).toHaveBeenCalledWith({ name: 'John Doe' });
  });

  it('should display an error message if API call fails', async () => {
    // Example for testing error states, often involving GraphQL mocks
    // setupGraphQLMocksForErrorScenario(); // Helper to set up Apollo mocks

    render(<MyComponent title="Error Test" />);
    // Trigger action that causes API call

    await user.click(screen.getByRole('button', { name: /fetch data/i }));

    expect(await screen.findByText(/failed to fetch data/i)).toBeInTheDocument();
  });

  describe('Specific Feature/Behavior', () => {
    it('should do X when Y happens', () => {
      // ...
    });
  });
});
```

## Querying Elements

Prefer querying elements by their accessible roles, labels, and text. This makes tests more resilient to implementation changes.

- **Priority of Queries (from Testing Library):**

  1.  `getByRole`, `findByRole`, `queryByRole`
  2.  `getByLabelText`, `findByLabelText`, `queryByLabelText`
  3.  `getByPlaceholderText`, `findByPlaceholderText`, `queryByPlaceholderText`
  4.  `getByText`, `findByText`, `queryByText`
  5.  `getByDisplayValue`, `findByDisplayValue`, `queryByDisplayValue`
  6.  `getByAltText`, `findByAltText`, `queryByAltText`
  7.  `getByTitle`, `findByTitle`, `queryByTitle`
  8.  `getByTestId`, `findByTestId`, `queryByTestId` (use sparingly, only for elements where other queries are not practical).

- Use `getBy...` for elements expected to be present.
- Use `queryBy...` for asserting an element is _not_ present.
- Use `findBy...` for elements that will appear asynchronously (it returns a Promise and includes `waitFor`).
- Use case-insensitive regular expressions for text matching where appropriate: `screen.getByText(/submit/i)`.

## Assertions

Use `expect` from Vitest with matchers from `@testing-library/jest-dom` (implicitly available via `setupTests.ts`).

- `expect(...).toBeInTheDocument()` (toBeInTheDocument() to be used only if needed)
- `expect(...).toBeVisible()`
- `expect(...).toBeDisabled()` / `expect(...).toBeEnabled()`
- `expect(...).toHaveAttribute('href', '/expected-url')`
- `expect(...).toHaveClass('expected-class')`
- `expect(mockFunction).toHaveBeenCalled()`
- `expect(mockFunction).toHaveBeenCalledTimes(number)`
- `expect(mockFunction).toHaveBeenCalledWith(arg1, arg2, ...)`

## Simulating User Interactions

Use `userEvent` from `@testing-library/user-event` for all user interactions. Always `await` user event calls.

```typescript
const user = userEvent.setup() // At the top of your describe block or test file

// Example interactions:
await user.click(screen.getByRole('button', { name: /click me/i }))
await user.type(screen.getByLabelText(/username/i), 'testuser')
await user.selectOptions(screen.getByRole('combobox'), 'optionValue')
await user.hover(element)
await user.keyboard('{enter}')
```

## Mocking

- **Vitest Mocks:**

  - `vi.fn()`: Create a mock function.
  - `vi.mock('path/to/module', () => ({ ... }))`: Mock a module. Ensure the factory function returns an object matching the module's exports.
  - `vi.spyOn(object, 'methodName')`: Spy on an existing method of an object.
  - `vi.clearAllMocks()`: Call in `beforeEach` to reset mock call counts and implementations.
  - `vi.restoreAllMocks()`: Call in `afterEach` or `afterAll` if you've used `vi.spyOn` and want to restore the original implementation.

- **GraphQL Mocking (`@apollo/client/testing`):**

  - Use `<MockedProvider mocks={[...]} addTypename={false}>` to wrap your component.
  - Define mocks as an array of objects, each with `request` (query, variables) and `result` (data or error).

  ```typescript
  import { MockedProvider } from '@apollo/client/testing';
  import { MY_QUERY } from './graphql';

  const mocks = [
    {
      request: {
        query: MY_QUERY,
        variables: { id: '1' },
      },
      result: {
        data: {
          item: { id: '1', name: 'Test Item' },
        },
      },
    },
    {
      request: {
        query: MY_QUERY,
        variables: { id: '2' },
      },
      error: new Error('Item not found'),
    },
  ];

  render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <MyComponentUsingQuery id="1" />
    </MockedProvider>
  );
  ```

## Asynchronous Tests

- Use `async/await` for tests involving asynchronous operations (e.g., user events, `findBy` queries, `waitFor`).
- Use `waitFor` from `@testing-library/react` when you need to wait for an assertion to pass after an asynchronous update that isn't directly tied to a `findBy` query or `userEvent`.

```typescript
await waitFor(() => {
  expect(screen.getByText(/data loaded/i)).toBeInTheDocument()
})
```

## Setup Helper Functions

For simple tests, you can use a setup function like thisL

```typescript
const setup = (props?: Partial<Props>) => {
  const defualtProps: Props = {}
  return render(<MyComponent {...defaultProps} {...props} />)
}


it('should render with data', async () => {
  const myMocks = [/* ... */];
  setup({ initialValue: 'test' }, myMocks);
  // ... assertions
});
```

For complex components or repetitive setup (like `MockedProvider` with many mocks), consider creating a `setup` helper function within your test file to keep tests DRY.

```typescript
const setup = (props?: Partial<Props>, providerMocks = []) => {
  const defualtProps: Props = {}
  return render(
    <MockedProvider mocks={providerMocks} addTypename={false}>
      <MyComponent {...defaultProps} {...props} />
    </MockedProvider>
  )
}

it('should render with data', async () => {
  const myMocks = [/* ... */];
  setup({ initialValue: 'test' }, myMocks);
  // ... assertions
});
```

## General Style and Best Practices

- **No Comments:** Avoid comments in test code. The test description and code should be self-explanatory. (As per global style guide)
- **Use Types:** Utilize TypeScript types for props, mock data, etc., to improve test maintainability.
- **Test Coverage:** Aim for good test coverage of critical user flows and edge cases.
- **Run Tests:** After writing or modifying tests, run them using `yarn test:ci <path/to/testfile.test.tsx>` to ensure they pass.
- **toBeInTheDocument()** This method is often unneeded. For example `getByText()` will fail if the text is not found, so `toBeInTheDocument()` is redundant. Do not use it if it is not needed.

By following these guidelines, we can build a robust and maintainable suite of unit tests.

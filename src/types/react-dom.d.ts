// The little of react-dom the web build uses itself. Its own types would be one more package for two functions.
declare module 'react-dom' {
  export function flushSync(work: () => void): void;
}
declare module 'react-dom/client' {
  export function createRoot(container: Element): { render(page: import('react').ReactNode): void; unmount(): void };
}

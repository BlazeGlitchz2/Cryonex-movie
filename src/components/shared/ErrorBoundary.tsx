import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      "ErrorBoundary caught a render crash:",
      error,
      info.componentStack,
    );
  }

  private tryAgain = (): void => {
    // remounts the children; if the crash repeats the boundary catches again
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error === null) {
      return this.props.children;
    }

    const message =
      this.state.error.message.trim() !== ""
        ? this.state.error.message
        : "An unexpected error stopped this view from rendering.";

    return (
      <div
        role="alert"
        className="mx-auto flex min-h-[70vh] max-w-7xl flex-col items-center justify-center px-4 py-10 text-center"
      >
        <div className="material-card flex w-full max-w-md flex-col items-center gap-3 rounded-card px-6 py-10">
          <h1 className="font-display text-xl font-bold text-ink">
            This view stopped working.
          </h1>
          <p className="text-sm leading-relaxed text-ink-dim">{message}</p>
          <p className="text-sm leading-relaxed text-ink-dim">
            The rest of Cryonex is unaffected. Try again, or reload the app if
            it keeps happening.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.tryAgain}
              className="flex h-11 items-center gap-2 rounded-ctl bg-accent px-7 text-sm font-bold text-canvas transition duration-[250ms] ease-in-out hover:bg-white/80 active:scale-[0.96]"
            >
              <RotateCcw size={20} aria-hidden="true" />
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex h-11 items-center rounded-ctl bg-white/10 px-7 text-sm font-bold text-ink transition-colors duration-[250ms] ease-in-out hover:bg-white/20 active:scale-[0.96]"
            >
              Reload app
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;

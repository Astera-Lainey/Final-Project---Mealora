import { Component, type ErrorInfo, type ReactNode } from "react";
import { resetPersistedAppState } from "../store/persistence";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Mealora recovered from a rendering error.", error, info.componentStack);
  }

  retry = () => this.setState({ error: null });

  resetAndReload = () => {
    resetPersistedAppState();
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <main
          role="alert"
          className="grid min-h-screen place-items-center bg-[#f7f3e8] p-6 text-[#173c2b]"
        >
          <section className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-xl sm:p-12">
            <p className="mb-2 text-sm font-bold uppercase tracking-widest">Mealora</p>
            <h1 className="mb-3 text-3xl font-bold">This page ran into a problem.</h1>
            <p className="mb-8 leading-relaxed">
              You can try rendering it again. If the problem continues, clear the saved Mealora data
              and reload. Your saved plan, meals, and profile will be reset.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={this.retry}
                className="rounded-full bg-[#1f5b3e] px-5 py-3 font-semibold text-white"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={this.resetAndReload}
                className="rounded-full border border-[#1f5b3e] px-5 py-3 font-semibold"
              >
                Clear saved data and reload
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

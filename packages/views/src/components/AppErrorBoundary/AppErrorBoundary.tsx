import { Component, type ErrorInfo, type ReactNode } from "react";
import { AppErrorFallback } from "./AppErrorFallback";

export interface AppErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
  onGoHome?: () => void;
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface AppErrorBoundaryState {
  error: Error | null;
  prevResetKey?: string;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  override state: AppErrorBoundaryState = { error: null, prevResetKey: undefined };

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: AppErrorBoundaryProps,
    state: AppErrorBoundaryState,
  ): Partial<AppErrorBoundaryState> | null {
    if (props.resetKey !== state.prevResetKey) {
      return { error: null, prevResetKey: props.resetKey };
    }

    return null;
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  private handleReset = () => {
    this.setState({ error: null });
  };

  private handleGoHome = () => {
    this.setState({ error: null });
    if (this.props.onGoHome) {
      this.props.onGoHome();

      return;
    }
    if (globalThis.location !== undefined) {
      globalThis.location.assign("/");
    }
  };

  override render() {
    if (this.state.error) {
      return (
        <AppErrorFallback
          error={this.state.error}
          onGoHome={this.handleGoHome}
          onRetry={this.handleReset}
        />
      );
    }

    return this.props.children;
  }
}

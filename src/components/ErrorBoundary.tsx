import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { canReloadForNewVersion, isCodeLoadFailure, reloadForNewVersion } from '../utils/staleVersion';
import firebaseConfig from '../../firebase-applet-config.json';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
  /** A code file is missing, normally because the site was updated while this page was open. */
  isLoadError: boolean;
  /** The page is about to load again by itself. */
  isReloading: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    isQuotaError: false,
    isPermissionError: false,
    isLoadError: false,
    isReloading: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const rawMsg = error?.message || 'An unexpected error occurred.';
    let parsedMsg = rawMsg;
    try {
      const parsed = JSON.parse(rawMsg);
      if (parsed && typeof parsed.error === 'string') {
        parsedMsg = `${parsed.error}${parsed.path ? ` (${parsed.operationType} ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error string
    }

    const lower = parsedMsg.toLowerCase();
    const isLoadError = isCodeLoadFailure(rawMsg);
    return {
      hasError: true,
      errorMessage: parsedMsg,
      isQuotaError: lower.includes('quota exceeded'),
      isPermissionError: lower.includes('missing or insufficient permissions') || lower.includes('permission_denied'),
      isLoadError,
      isReloading: isLoadError && canReloadForNewVersion(),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
    if (this.state.isReloading) reloadForNewVersion();
  }

  private handleReset = () => {
    // React keeps a failed download, so only a real reload can fix this one.
    if (this.state.isLoadError) {
      reloadForNewVersion();
      return;
    }
    this.setState({
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
      isPermissionError: false,
      isLoadError: false,
      isReloading: false,
    });
  };

  public render() {
    if (this.state.isReloading) {
      return (
        <div role="status" className="min-h-screen flex items-center justify-center bg-background px-4 py-16">
          <p className="text-sm text-muted-foreground">Loading the latest version of the page…</p>
        </div>
      );
    }

    if (this.state.hasError) {
      const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

      return (
        <div className="min-h-screen flex items-center justify-center bg-background px-4 py-16">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 shadow-xl text-center space-y-4">
            <AlertCircle className="size-12 text-destructive mx-auto" />
            <h2 className="font-display text-2xl font-bold text-foreground">
              {this.state.isQuotaError
                ? 'Database Usage Quota Reached'
                : this.state.isPermissionError
                ? 'Access Permission Required'
                : this.state.isLoadError
                ? 'This page did not load'
                : 'Something went wrong'}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {this.state.isQuotaError ? (
                <>
                  The daily free-tier Firestore usage quota has been reached. Quota resets tomorrow, or you can
                  review your plan in Firebase Console.
                </>
              ) : this.state.isPermissionError ? (
                <>
                  You do not have permission to perform this database action. Please sign in with an authorized
                  verified account and try again.
                </>
              ) : this.state.isLoadError ? (
                'Please check your internet connection, then reload the page.'
              ) : (
                'We encountered an unexpected application error. You can retry or reload the page.'
              )}
            </p>
            {!this.state.isLoadError && (
              <div className="rounded-lg bg-muted/60 border border-border px-3 py-2 text-xs font-mono text-muted-foreground break-words text-left">
                {this.state.errorMessage}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {this.state.isQuotaError && (
                <a
                  href={upgradeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors"
                >
                  Open Firebase Console
                </a>
              )}
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                {this.state.isLoadError ? 'Reload the page' : 'Try Again'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] rounded-[20px] p-8 text-center">
            <div className="w-12 h-12 rounded-[14px] bg-[#FEF2F2] dark:bg-[#2A1414] text-[#DC2626] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-[#14251F] dark:text-[#EDF4F0]">
              Something unexpected happened
            </h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
              The page encountered an error while loading. Reload to try again.
            </p>
            <div className="mt-6 flex justify-center">
              <Button
                variant="primary"
                onClick={() => window.location.reload()}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                Reload Page
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

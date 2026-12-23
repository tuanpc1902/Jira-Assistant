import { Component, type ReactNode } from 'react';
import { tr } from './i18n';
import { Modal } from './uiPrimitives';

type Props = {
  children: ReactNode;
  /** A new value clears the error, so opening another screen works without a page reload. */
  resetKey?: unknown;
  /** Set for popups: the message is shown in a dialog that can be closed. */
  close?: () => void;
};

/**
 * Keeps one broken screen from blanking the whole app. It also covers screens that cannot be
 * downloaded, for example a tab left open while the app was rebuilt; React keeps that failure for
 * lazy screens, so the way out is a page reload and not a retry in place.
 */
export class ErrorBoundary extends Component<Props, { error: unknown }> {
  override state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error() };
  }
  override componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }
  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const message = (
      <section className="app-error" role="alert">
        {!this.props.close && <h2>{tr('errors:screenTitle')}</h2>}
        <p>{tr('errors:screenHelp')}</p>
        <button type="button" className="button button-primary" onClick={() => location.reload()}>{tr('common:reloadPage')}</button>
        {error instanceof Error && error.message && (
          <details><summary>{tr('errors:screenDetails')}</summary><pre>{error.message}</pre></details>
        )}
      </section>
    );
    return this.props.close ? <Modal title={tr('errors:screenTitle')} close={this.props.close}>{message}</Modal> : message;
  }
}

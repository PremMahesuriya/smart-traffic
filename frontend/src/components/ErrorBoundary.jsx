import { Component } from 'react';

// Shows a way out instead of a blank page when something unexpected fails
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="login">
        <h1>This page could not be shown</h1>
        <p>Load it again. If that does not help, check your internet connection.</p>
        <button type="button" className="button" onClick={() => window.location.reload()}>Load again</button>
      </main>
    );
  }
}

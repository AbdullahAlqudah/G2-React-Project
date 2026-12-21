import { Component } from 'react'

export default class RouteErrorBoundary extends Component {
  state = { failed: false, pathname: this.props.pathname }

  static getDerivedStateFromProps({ pathname }, state) {
    return pathname === state.pathname ? null : { failed: false, pathname }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section className="cp1">
        <div className="cp-center-card">
          <p role="alert">{this.props.message}</p>
          <button type="button" className="cp-btn cp-primary" onClick={() => window.location.reload()}>
            {this.props.reloadLabel}
          </button>
        </div>
      </section>
    )
  }
}

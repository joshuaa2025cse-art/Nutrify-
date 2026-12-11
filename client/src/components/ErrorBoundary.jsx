import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || "Unexpected rendering error" };
  }

  componentDidCatch(error, info) {
    console.error("Nutrify UI ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
          <h3 style={{ marginBottom: 8 }}>Something tripped in this view</h3>
          <p className="muted-sub" style={{ marginBottom: 16 }}>
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            className="gradient-pill-btn compact-btn"
            onClick={() => this.setState({ hasError: false, errorMessage: "" })}
          >
            Recover View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

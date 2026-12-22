import { Component, type ReactNode } from "react";
import { plain } from "./plain";

/** Without 3D the museum can't be drawn; show the works as a list instead of an empty page. */
export class NoMuseum extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div dangerouslySetInnerHTML={{ __html: plain }} /> : this.props.children;
  }
}

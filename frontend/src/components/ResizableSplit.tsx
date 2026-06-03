import { useCallback, useEffect, useRef, useState } from "react";

interface ResizableSplitProps {
  left: React.ReactNode;
  right: React.ReactNode;
  /** horizontal: 左右分栏；vertical: 上下分栏 */
  direction?: "horizontal" | "vertical";
  defaultLeftPct?: number;
  minLeftPx?: number;
  minRightPx?: number;
  className?: string;
  style?: React.CSSProperties;
}

export default function ResizableSplit({
  left,
  right,
  direction = "horizontal",
  defaultLeftPct = 38,
  minLeftPx = 300,
  minRightPx = 380,
  className = "",
  style,
}: ResizableSplitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [firstPct, setFirstPct] = useState(defaultLeftPct);
  const [dragging, setDragging] = useState(false);
  const vertical = direction === "vertical";

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setDragging(true);
      document.body.style.cursor = vertical ? "row-resize" : "col-resize";
      document.body.style.userSelect = "none";
    },
    [vertical],
  );

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!dragging || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (vertical) {
        const total = rect.height;
        let py = e.clientY - rect.top;
        py = Math.max(minLeftPx, Math.min(total - minRightPx, py));
        setFirstPct((py / total) * 100);
      } else {
        const total = rect.width;
        let px = e.clientX - rect.left;
        px = Math.max(minLeftPx, Math.min(total - minRightPx, px));
        setFirstPct((px / total) * 100);
      }
    }
    function onMouseUp() {
      if (!dragging) return;
      setDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    if (dragging) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [dragging, minLeftPx, minRightPx, vertical]);

  const splitClass = [
    "resizable-split",
    vertical ? "resizable-split-vertical" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const firstPaneStyle: React.CSSProperties = vertical
    ? { height: `${firstPct}%`, width: "100%" }
    : { width: `${firstPct}%` };

  return (
    <div ref={containerRef} className={splitClass} style={style}>
      <div className="resizable-split-pane resizable-split-pane-first" style={firstPaneStyle}>
        {left}
      </div>
      <div
        className={`split-resize-handle${vertical ? " split-resize-handle-vertical" : ""}${dragging ? " dragging" : ""}`}
        onMouseDown={onMouseDown}
      />
      <div className="resizable-split-pane resizable-split-pane-second">{right}</div>
    </div>
  );
}

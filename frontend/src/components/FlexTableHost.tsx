import type { ReactNode } from "react";
import { useElementHeight } from "../hooks/useElementHeight";

interface FlexTableHostProps {
  /** 传入计算后的 scroll.y（像素） */
  children: (scrollY: number | undefined) => ReactNode;
  className?: string;
}

/** 在 flex 布局中占满剩余高度，并为内部 Table 提供自适应 scroll.y */
export default function FlexTableHost({ children, className }: FlexTableHostProps) {
  const { ref, height } = useElementHeight<HTMLDivElement>();
  const scrollY = height > 56 ? height - 8 : undefined;

  return (
    <div ref={ref} className={className ? `table-scroll-host ${className}` : "table-scroll-host"}>
      {children(scrollY)}
    </div>
  );
}

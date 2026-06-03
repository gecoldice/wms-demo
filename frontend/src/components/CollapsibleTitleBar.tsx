import { Button } from "antd";
import { DownOutlined, UpOutlined } from "@ant-design/icons";

interface CollapsibleTitleBarProps {
  title: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  className?: string;
  toggleTitle?: string;
}

/** 标题在左、折叠箭头在右 */
export default function CollapsibleTitleBar({
  title,
  expanded,
  onToggle,
  className,
  toggleTitle,
}: CollapsibleTitleBarProps) {
  return (
    <div className={`collapsible-title-bar${className ? ` ${className}` : ""}`}>
      <span className="collapsible-title">{title}</span>
      <Button
        type="text"
        size="small"
        className="collapsible-title-toggle"
        icon={expanded ? <UpOutlined /> : <DownOutlined />}
        onClick={onToggle}
        title={toggleTitle ?? (expanded ? "收起" : "展开")}
      />
    </div>
  );
}

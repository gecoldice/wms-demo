import { Collapse, type CollapseProps } from "antd";

/** Ant Design Collapse，折叠箭头统一在标题右侧 */
export default function AppCollapse(props: CollapseProps) {
  return <Collapse expandIconPosition="end" {...props} />;
}

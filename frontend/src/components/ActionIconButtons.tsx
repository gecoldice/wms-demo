import type { ReactNode } from "react";
import { Button } from "antd";
import type { ButtonProps } from "antd";
import {
  CheckOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  FileExcelOutlined,
  ImportOutlined,
  InboxOutlined,
  LockOutlined,
  LoginOutlined,
  MinusOutlined,
  PartitionOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  AuditOutlined,
  SendOutlined,
  ShoppingCartOutlined,
  StopOutlined,
  SyncOutlined,
  UploadOutlined,
  VerticalAlignTopOutlined,
} from "@ant-design/icons";

type IconBtnProps = Omit<ButtonProps, "icon" | "children"> & { title: string };

function iconBtn(icon: ReactNode, defaults: ButtonProps, { title, ...rest }: IconBtnProps) {
  return <Button {...defaults} icon={icon} title={title} aria-label={title} {...rest} />;
}

export const QueryButton = (props: IconBtnProps) =>
  iconBtn(<SearchOutlined />, { type: "primary", size: "small" }, props);

export const ResetButton = (props: IconBtnProps) =>
  iconBtn(<ReloadOutlined />, { size: "small" }, props);

export const ImportButton = (props: IconBtnProps) =>
  iconBtn(<ImportOutlined />, { type: "text", size: "small" }, props);

export const ExportButton = (props: IconBtnProps) =>
  iconBtn(<ExportOutlined />, { type: "text", size: "small" }, props);

export const TemplateButton = (props: IconBtnProps) =>
  iconBtn(<FileExcelOutlined />, { type: "text", size: "small" }, props);

export const CreateButton = (props: IconBtnProps) =>
  iconBtn(<PlusOutlined />, { type: "text", size: "small" }, props);

export const AddButton = (props: IconBtnProps) =>
  iconBtn(<PlusOutlined />, { type: "primary" }, props);

export const EditButton = (props: IconBtnProps) =>
  iconBtn(<EditOutlined />, { type: "text", size: "small" }, props);

export const DeleteButton = (props: IconBtnProps) =>
  iconBtn(<MinusOutlined />, { type: "text", size: "small", danger: true }, props);

export const SubmitButton = (props: IconBtnProps) =>
  iconBtn(<AuditOutlined />, { type: "text", size: "small" }, props);

export const SaveButton = (props: IconBtnProps) =>
  iconBtn(<SaveOutlined />, { type: "primary", size: "small" }, props);

export const CloseButton = (props: IconBtnProps) =>
  iconBtn(<CloseOutlined />, { size: "small" }, props);

export const RefreshButton = (props: IconBtnProps) =>
  iconBtn(<SyncOutlined />, { size: "small" }, props);

export const LoginButton = (props: IconBtnProps) =>
  iconBtn(<LoginOutlined />, { type: "primary", htmlType: "submit", block: true }, props);

export const ConfirmButton = (props: IconBtnProps) =>
  iconBtn(<CheckOutlined />, { type: "primary" }, props);

export const CancelButton = (props: IconBtnProps) =>
  iconBtn(<CloseOutlined />, {}, props);

export const UploadButton = (props: IconBtnProps) =>
  iconBtn(<UploadOutlined />, { size: "small" }, props);

export const LockButton = (props: IconBtnProps) =>
  iconBtn(<LockOutlined />, {}, props);

export const RemoveLineButton = (props: IconBtnProps) =>
  iconBtn(<DeleteOutlined />, { danger: true }, props);

export const DashedAddButton = (props: IconBtnProps) =>
  iconBtn(<PlusOutlined />, { type: "dashed", block: true }, props);

export const AllocateButton = (props: IconBtnProps) =>
  iconBtn(<PartitionOutlined />, { size: "small", type: "primary" }, props);

export const PickButton = (props: IconBtnProps) =>
  iconBtn(<ShoppingCartOutlined />, { size: "small", type: "primary" }, props);

export const VerifyActionButton = (props: IconBtnProps) =>
  iconBtn(<CheckOutlined />, { size: "small", type: "primary" }, props);

export const ShipButton = (props: IconBtnProps) =>
  iconBtn(<SendOutlined />, { size: "small", type: "primary" }, props);

export const ReceiveActionButton = (props: IconBtnProps) =>
  iconBtn(<InboxOutlined />, { size: "small", type: "primary" }, props);

export const PutawayActionButton = (props: IconBtnProps) =>
  iconBtn(<VerticalAlignTopOutlined />, { size: "small" }, props);

export const StartActionButton = (props: IconBtnProps) =>
  iconBtn(<PlayCircleOutlined />, { size: "small" }, props);

export const VoidButton = (props: IconBtnProps) =>
  iconBtn(<StopOutlined />, { size: "small", danger: true }, props);

export const CountEntryButton = (props: IconBtnProps) =>
  iconBtn(<EditOutlined />, {}, props);

export const BlockButton = (props: IconBtnProps) =>
  iconBtn(<StopOutlined />, { type: "text", size: "small", danger: true }, props);

export const EnableButton = (props: IconBtnProps) =>
  iconBtn(<CheckCircleOutlined />, { type: "text", size: "small" }, props);

export const ReceiveConfirmButton = (props: IconBtnProps) =>
  iconBtn(<CheckOutlined />, { type: "primary" }, props);

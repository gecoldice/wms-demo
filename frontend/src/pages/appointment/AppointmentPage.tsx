import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  message,
} from 'antd';
import dayjs from 'dayjs';
import RelatedDataSelect, { ENTITY_SELECT } from '../../components/RelatedDataSelect';
import { masterApi, type Warehouse } from '../master/api';
import {
  appointmentApi,
  type DriverAppointment,
  type TimeSlotBusy,
} from './api';

const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  SUBMITTED: 'blue',
  VEHICLE_CHECK: 'processing',
  PENDING_REVIEW: 'orange',
  APPROVED: 'green',
  REJECTED: 'red',
  CHECKED_IN: 'cyan',
  COMPLETED: 'purple',
  CANCELLED: 'red',
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: '草稿',
  SUBMITTED: '已提交',
  VEHICLE_CHECK: '待车检',
  PENDING_REVIEW: '车检待审',
  APPROVED: '已通过',
  REJECTED: '已拒绝',
  CHECKED_IN: '已进场',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
};

const BUSY_COLOR: Record<string, string> = {
  LOW: 'green',
  MEDIUM: 'gold',
  HIGH: 'orange',
  CRITICAL: 'red',
};

export default function AppointmentPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState<string>();
  const [appointments, setAppointments] = useState<DriverAppointment[]>([]);
  const [geoAlerts, setGeoAlerts] = useState<DriverAppointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<DriverAppointment | null>(null);
  const [slots, setSlots] = useState<TimeSlotBusy[]>([]);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, g] = await Promise.all([
        appointmentApi.list({ warehouseId }),
        appointmentApi.listGeoAlerts(warehouseId),
      ]);
      setAppointments(a.data);
      setGeoAlerts(g.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [warehouseId]);

  useEffect(() => {
    masterApi.listWarehouses().then((r) => {
      setWarehouses(r.data);
      if (r.data[0]) setWarehouseId(r.data[0].id);
    });
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  async function loadSlots(date: string) {
    if (!warehouseId) return;
    try {
      const res = await appointmentApi.getTimeSlots(warehouseId, date);
      setSlots(res.data);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function createAppointment(forceBusy = false) {
    const v = await form.validateFields();
    try {
      await appointmentApi.create({
        warehouseId,
        driverName: v.driverName,
        driverPhone: v.driverPhone,
        plateNumber: v.plateNumber,
        isHazmat: v.isHazmat ?? false,
        slotDate: v.slotDate.format('YYYY-MM-DD'),
        slotStart: v.slotStart,
        slotEnd: v.slotEnd,
        poOrderNo: v.poOrderNo,
        deliveryNoteNo: v.deliveryNoteNo,
        idCardUrl: v.idCardUrl || 'upload://id-card',
        drivingLicenseUrl: v.drivingLicenseUrl || 'upload://driving-license',
        vehicleLicenseUrl: v.vehicleLicenseUrl || 'upload://vehicle-license',
        transportPermitUrl: v.transportPermitUrl,
        escortCertUrl: v.escortCertUrl,
        confirmedBusyWarning: forceBusy,
      });
      message.success('预约已创建');
      setCreateOpen(false);
      form.resetFields();
      load();
    } catch (e) {
      const msg = String(e);
      if (msg.includes('requireConfirm') || msg.includes('繁忙')) {
        Modal.confirm({
          title: '时段较忙',
          content: '当前时段繁忙度较高，是否仍坚持预约？',
          onOk: () => createAppointment(true),
        });
      } else {
        message.error(msg);
      }
    }
  }

  async function reviewVehicle(id: string, status: string) {
    try {
      await appointmentApi.reviewVehicle(id, { status });
      message.success(status === 'APPROVED' ? '车检通过' : '车检拒绝');
      load();
      setDetail(null);
    } catch (e) {
      message.error(String(e));
    }
  }

  async function approveGate(id: string) {
    try {
      await appointmentApi.approveGate(id);
      message.success('道闸放行指令已发送（接口预留）');
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  const columns = [
    { title: '预约号', dataIndex: 'appointmentNo', width: 140 },
    { title: '司机', dataIndex: 'driverName', width: 80 },
    { title: '手机', dataIndex: 'driverPhone', width: 120 },
    { title: '车牌', dataIndex: 'plateNumber', width: 100 },
    {
      title: '时段',
      width: 160,
      render: (_: unknown, r: DriverAppointment) =>
        `${dayjs(r.slotDate).format('MM-DD')} ${r.slotStart}-${r.slotEnd}`,
    },
    {
      title: '繁忙度',
      width: 90,
      render: (_: unknown, r: DriverAppointment) =>
        r.busyLevel ? (
          <Tag color={BUSY_COLOR[r.busyLevel]}>{r.busyLevel}</Tag>
        ) : (
          '-'
        ),
    },
    {
      title: '状态',
      width: 100,
      render: (_: unknown, r: DriverAppointment) => (
        <Tag color={STATUS_COLOR[r.status]}>
          {STATUS_LABEL[r.status] ?? r.status}
        </Tag>
      ),
    },
    {
      title: '关联PO',
      width: 120,
      render: (_: unknown, r: DriverAppointment) =>
        r.inboundOrder?.orderNo ?? r.poOrderNo ?? '-',
    },
    {
      title: '操作',
      width: 200,
      render: (_: unknown, r: DriverAppointment) => (
        <Space size={4} wrap>
          <Button size="small" onClick={() => setDetail(r)}>
            详情
          </Button>
          {r.status === 'PENDING_REVIEW' && (
            <>
              <Button
                size="small"
                type="primary"
                onClick={() => reviewVehicle(r.id, 'APPROVED')}
              >
                车检通过
              </Button>
              <Button
                size="small"
                danger
                onClick={() => reviewVehicle(r.id, 'REJECTED')}
              >
                拒绝
              </Button>
            </>
          )}
          {(r.status === 'APPROVED' || r.geoEnteredAt) && (
            <Button size="small" onClick={() => approveGate(r.id)}>
              放行
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="司机预约管理"
      extra={
        <Space>
          <RelatedDataSelect
            style={{ width: 200 }}
            value={warehouseId}
            onChange={setWarehouseId}
            items={warehouses}
            config={ENTITY_SELECT.warehouse}
          />
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            新建预约（PC代录）
          </Button>
        </Space>
      }
    >
      {geoAlerts.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <Space>
              <Badge count={geoAlerts.length} />
              电子围栏提醒：{geoAlerts.length} 辆车已进入 50 米范围，待确认放行
            </Space>
          }
          action={
            <Button size="small" onClick={() => approveGate(geoAlerts[0].id)}>
              确认放行 {geoAlerts[0].plateNumber}
            </Button>
          }
        />
      )}

      <Table
        rowKey="id"
        loading={loading}
        dataSource={appointments}
        columns={columns}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title="新建预约（PC 代录 / 小程序接口预留）"
        open={createOpen}
        onOk={() => createAppointment()}
        onCancel={() => setCreateOpen(false)}
        width={720}
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="driverName" label="司机姓名" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="driverPhone" label="手机号" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="plateNumber" label="车牌号" rules={[{ required: true }]}>
                <Input placeholder="沪A12345" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="poOrderNo" label="PO 单号">
                <Input placeholder="拍照 OCR 或手工录入" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="deliveryNoteNo" label="送货单 DN">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="isHazmat" label="危险品车辆" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="slotDate"
                label="预约日期"
                rules={[{ required: true }]}
                initialValue={dayjs()}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  onChange={(d) => d && loadSlots(d.format('YYYY-MM-DD'))}
                />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item label="预约时段" required>
                <Space wrap>
                  {slots.map((s) => (
                    <Button
                      key={s.slotStart}
                      size="small"
                      type={
                        form.getFieldValue('slotStart') === s.slotStart
                          ? 'primary'
                          : 'default'
                      }
                      onClick={() => {
                        form.setFieldsValue({
                          slotStart: s.slotStart,
                          slotEnd: s.slotEnd,
                        });
                      }}
                    >
                      {s.slotStart}-{s.slotEnd}{' '}
                      <Tag color={BUSY_COLOR[s.busyLevel]}>{s.busyLevel}</Tag>
                    </Button>
                  ))}
                  {!slots.length && (
                    <Button
                      size="small"
                      onClick={() =>
                        loadSlots(dayjs().format('YYYY-MM-DD'))
                      }
                    >
                      加载时段
                    </Button>
                  )}
                </Space>
              </Form.Item>
              <Form.Item name="slotStart" hidden>
                <Input />
              </Form.Item>
              <Form.Item name="slotEnd" hidden>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Alert
            type="info"
            showIcon
            message="证件上传（身份证/驾驶证/行驶证必填）由小程序实现，PC 代录使用占位 URL"
          />
        </Form>
      </Modal>

      <Drawer
        title={`预约详情 · ${detail?.appointmentNo}`}
        open={!!detail}
        onClose={() => setDetail(null)}
        width={480}
      >
        {detail && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="司机">
              {detail.driverName} / {detail.driverPhone}
            </Descriptions.Item>
            <Descriptions.Item label="车牌">{detail.plateNumber}</Descriptions.Item>
            <Descriptions.Item label="时段">
              {dayjs(detail.slotDate).format('YYYY-MM-DD')} {detail.slotStart}-
              {detail.slotEnd}
            </Descriptions.Item>
            <Descriptions.Item label="繁忙度">
              {detail.busyLevel} ({detail.busyScore})
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              {STATUS_LABEL[detail.status]}
            </Descriptions.Item>
            <Descriptions.Item label="PO">
              {detail.poOrderNo ?? detail.inboundOrder?.orderNo ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label="进场时间">
              {detail.geoEnteredAt
                ? dayjs(detail.geoEnteredAt).format('HH:mm:ss')
                : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="缴费">
              {detail.feePaid ? '已缴' : detail.feeApproved ? '审批放行' : '未缴'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </Card>
  );
}

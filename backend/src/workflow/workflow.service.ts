import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuthUserContext } from '../auth/auth.types';

@Injectable()
export class WorkflowService {
  constructor(private readonly prisma: PrismaService) {}

  async listDefinitions() {
    const data = await this.prisma.workflowDefinition.findMany({
      include: { nodes: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { code: 'asc' },
    });
    return { data };
  }

  async getDefinition(code: string) {
    const def = await this.prisma.workflowDefinition.findUnique({
      where: { code },
      include: { nodes: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!def) throw new NotFoundException(`Workflow ${code} not found`);
    return { data: def };
  }

  async listTasks(
    user: AuthUserContext,
    status = 'PENDING',
    warehouseId?: string,
  ) {
    const where: Record<string, unknown> = { status };
    if (warehouseId) {
      where.instance = { warehouseId };
    }
    where.OR = [
      { assigneeId: user.id },
      ...(user.roles.length
        ? [{ assigneeRole: { in: user.roles }, assigneeId: null }]
        : []),
    ];

    const data = await this.prisma.workflowTask.findMany({
      where,
      include: {
        instance: { include: { definition: true } },
        node: true,
        assignee: { select: { id: true, username: true, displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data };
  }

  async startInstance(params: {
    workflowCode: string;
    businessType: string;
    businessId: string;
    warehouseId?: string;
    creatorId?: string;
    context?: Record<string, unknown>;
  }) {
    const def = await this.prisma.workflowDefinition.findUnique({
      where: { code: params.workflowCode },
      include: { nodes: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!def?.isActive) throw new NotFoundException('Workflow not found or inactive');
    if (!def.nodes.length) throw new BadRequestException('Workflow has no nodes');

    const instance = await this.prisma.workflowInstance.create({
      data: {
        definitionId: def.id,
        businessType: params.businessType,
        businessId: params.businessId,
        warehouseId: params.warehouseId ?? null,
        creatorId: params.creatorId ?? null,
        context: (params.context ?? {}) as object,
        status: 'IN_APPROVAL',
      },
    });

    await this.prisma.workflowHistory.create({
      data: {
        instanceId: instance.id,
        actorId: params.creatorId ?? null,
        action: 'START',
        fromStatus: null,
        toStatus: 'IN_APPROVAL',
      },
    });

    const firstNode = def.nodes[0];
    await this.createTaskForNode(instance.id, firstNode);

    return { data: instance };
  }

  async approveTask(
    taskId: string,
    user: AuthUserContext,
    comment?: string,
  ) {
    const task = await this.loadTask(taskId);
    this.assertCanAct(task, user);

    const now = new Date();
    await this.prisma.workflowTask.update({
      where: { id: taskId },
      data: { status: 'APPROVED', comment, completedAt: now, assigneeId: user.id },
    });

    const instance = task.instance;
    const nodes = instance.definition.nodes;
    const currentIdx = nodes.findIndex((n) => n.id === task.nodeId);
    const nextNode = nodes[currentIdx + 1];

    await this.prisma.workflowHistory.create({
      data: {
        instanceId: instance.id,
        taskId,
        actorId: user.id,
        action: 'APPROVE',
        fromStatus: instance.status,
        toStatus: nextNode ? 'IN_APPROVAL' : 'APPROVED',
        comment,
      },
    });

    if (nextNode) {
      await this.createTaskForNode(instance.id, nextNode);
      return { data: { instanceId: instance.id, status: 'IN_APPROVAL' } };
    }

    await this.prisma.workflowInstance.update({
      where: { id: instance.id },
      data: { status: 'APPROVED' },
    });
    await this.applyBusinessOnComplete(instance, 'APPROVED');
    return { data: { instanceId: instance.id, status: 'APPROVED' } };
  }

  async rejectTask(
    taskId: string,
    user: AuthUserContext,
    comment?: string,
    reasonCode?: string,
  ) {
    const task = await this.loadTask(taskId);
    this.assertCanAct(task, user);

    const now = new Date();
    await this.prisma.workflowTask.update({
      where: { id: taskId },
      data: {
        status: 'REJECTED',
        comment: comment ?? reasonCode,
        completedAt: now,
        assigneeId: user.id,
      },
    });

    await this.prisma.workflowInstance.update({
      where: { id: task.instanceId },
      data: { status: 'REJECTED' },
    });

    await this.prisma.workflowHistory.create({
      data: {
        instanceId: task.instanceId,
        taskId,
        actorId: user.id,
        action: 'REJECT',
        fromStatus: task.instance.status,
        toStatus: 'REJECTED',
        comment: comment ?? reasonCode,
      },
    });

    await this.applyBusinessOnComplete(task.instance, 'REJECTED');

    return { data: { instanceId: task.instanceId, status: 'REJECTED' } };
  }

  async getInstanceByBusiness(businessType: string, businessId: string) {
    const instance = await this.prisma.workflowInstance.findFirst({
      where: { businessType, businessId },
      include: {
        definition: true,
        tasks: { include: { node: true }, orderBy: { createdAt: 'asc' } },
        histories: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: instance };
  }

  private async loadTask(taskId: string) {
    const task = await this.prisma.workflowTask.findUnique({
      where: { id: taskId },
      include: {
        instance: { include: { definition: { include: { nodes: { orderBy: { sortOrder: 'asc' } } } } } },
        node: true,
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    if (task.status !== 'PENDING') throw new BadRequestException('Task already completed');
    return task;
  }

  private assertCanAct(
    task: { assigneeId: string | null; assigneeRole: string | null; status: string },
    user: AuthUserContext,
  ) {
    if (user.permissions.includes('*')) return;
    if (task.assigneeId && task.assigneeId !== user.id) {
      throw new BadRequestException('Not assigned to this task');
    }
    if (!task.assigneeId && task.assigneeRole && !user.roles.includes(task.assigneeRole)) {
      throw new BadRequestException('Role not authorized for this task');
    }
    if (!user.permissions.includes('workflow.task.approve')) {
      throw new BadRequestException('Missing workflow.task.approve permission');
    }
  }

  private async createTaskForNode(
    instanceId: string,
    node: { id: string; assigneeRule: string; slaHours: number | null },
  ) {
    const assigneeRole = this.parseRoleFromRule(node.assigneeRule);
    const dueAt = node.slaHours
      ? new Date(Date.now() + node.slaHours * 3600 * 1000)
      : null;
    return this.prisma.workflowTask.create({
      data: {
        instanceId,
        nodeId: node.id,
        assigneeRole,
        status: 'PENDING',
        dueAt,
      },
    });
  }

  private parseRoleFromRule(rule: string): string | null {
    const match = rule.match(/role:([A-Z_]+)/i);
    return match ? match[1].toUpperCase() : null;
  }

  private async applyBusinessOnComplete(
    instance: { id: string; businessType: string; businessId: string; definition: { code: string } },
    outcome: 'APPROVED' | 'REJECTED',
  ) {
    if (instance.businessType === 'WMS_EXCEPTION') {
      await this.prisma.wmsException.update({
        where: { id: instance.businessId },
        data: {
          handleStatus: outcome === 'APPROVED' ? 'RESOLVED' : 'REJECTED',
          handleResult: outcome === 'APPROVED' ? this.defaultApproveResult(instance.definition.code) : 'REJECT',
          approvedAt: new Date(),
        },
      });
    }
    if (instance.businessType === 'APPOINTMENT_FEE' && outcome === 'APPROVED') {
      await this.prisma.driverAppointment.update({
        where: { id: instance.businessId },
        data: { feeApproved: true },
      });
    }
    if (instance.businessType === 'MATERIAL_APPROVAL') {
      await this.completeMaterialApproval(instance.businessId, outcome);
    }
  }

  private async completeMaterialApproval(
    approvalId: string,
    outcome: 'APPROVED' | 'REJECTED',
  ) {
    const approval = await this.prisma.materialApproval.findUnique({
      where: { id: approvalId },
    });
    if (!approval) return;

    const lines = await this.prisma.orderMaterialLine.findMany({
      where: { approvalId, status: 'PENDING_APPROVAL' },
      include: { material: { include: { inventories: true } } },
    });

    if (outcome === 'APPROVED') {
      for (const line of lines) {
        await this.prisma.orderMaterialLine.update({
          where: { id: line.id },
          data: { status: 'APPROVED' },
        });
      }
      await this.prisma.materialApproval.update({
        where: { id: approvalId },
        data: { status: 'APPROVED', approvedAt: new Date() },
      });
      return;
    }

    const owner = await this.prisma.owner.findFirst({ where: { isActive: true } });
    const ownerId = owner?.id;
    for (const line of lines) {
      const invs = line.material.inventories;
      const reserved = invs.reduce((s, i) => s + Number(i.qtyReserved), 0);
      const releaseQty = Math.min(
        reserved,
        Number(line.requestedQty) - Number(line.fulfilledQty),
      );

      if (releaseQty > 0 && line.material.warehouseId && ownerId) {
        const inv = await this.prisma.materialInventory.findFirst({
          where: {
            ownerId,
            materialId: line.materialId,
            warehouseId: line.material.warehouseId,
            locationId: line.material.locationId,
          },
        });
        if (inv) {
          await this.prisma.materialInventory.update({
            where: { id: inv.id },
            data: { qtyReserved: { decrement: releaseQty } },
          });
          await this.prisma.materialInventoryTransaction.create({
            data: {
              materialId: line.materialId,
              txnType: 'RELEASE',
              qtyDelta: -releaseQty,
              refType: line.refType,
              refId: line.refId,
              remark: '审批驳回释放预留',
            },
          });
        }
      }

      await this.prisma.orderMaterialLine.update({
        where: { id: line.id },
        data: { status: 'REJECTED' },
      });
    }

    await this.prisma.materialApproval.update({
      where: { id: approvalId },
      data: { status: 'REJECTED', approvedAt: new Date() },
    });
  }

  private defaultApproveResult(wfCode: string): string {
    const map: Record<string, string> = {
      'WF-01': 'SPECIAL_RECEIVE',
      'WF-02': 'SPECIAL_RECEIVE',
      'WF-03': 'SPECIAL_RECEIVE',
      'WF-04': 'TEMP_LOCATION',
      'WF-05': 'ADJUST_PO',
      'WF-06': 'RETURN',
    };
    return map[wfCode] ?? 'SPECIAL_RECEIVE';
  }
}

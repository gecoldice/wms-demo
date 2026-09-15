import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { BillingService } from './billing.service';
import { DataScopeService } from '../auth/data-scope.service';
import {
  BindOrdersDto,
  BillableOrderQueryDto,
  CostPriceQueryDto,
  CreateStatementDto,
  CustomerQuoteQueryDto,
  StatementQueryDto,
  UpsertCostPriceDto,
  UpsertCustomerQuoteDto,
} from './dto/billing.dto';

@Controller('billing')
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly dataScope: DataScopeService,
  ) {}

  @Post('init')
  initFoundation() {
    return this.billing.ensureBillingFoundation();
  }

  @Get('fee-catalog')
  listFeeCatalog() {
    return this.billing.listFeeCatalog();
  }

  // ---- 成本价格维护（服务报价） ----
  @Get('cost-prices')
  listCostPrices(@Query() query: CostPriceQueryDto) {
    return this.billing.listCostPrices(query);
  }

  @Post('cost-prices')
  createCostPrice(@Body() body: UpsertCostPriceDto) {
    return this.billing.createCostPrice(body);
  }

  @Put('cost-prices/:id')
  updateCostPrice(@Param('id') id: string, @Body() body: UpsertCostPriceDto) {
    return this.billing.updateCostPrice(id, body);
  }

  @Delete('cost-prices/:id')
  deleteCostPrice(@Param('id') id: string) {
    return this.billing.deleteCostPrice(id);
  }

  // ---- 客户服务报价 ----
  @Get('customers/:customerId/quotes')
  listCustomerQuotes(
    @Param('customerId') customerId: string,
    @Query() query: CustomerQuoteQueryDto,
  ) {
    return this.billing.listCustomerQuotes(customerId, query);
  }

  @Post('customers/:customerId/quotes')
  createCustomerQuote(
    @Param('customerId') customerId: string,
    @Body() body: UpsertCustomerQuoteDto,
  ) {
    return this.billing.createCustomerQuote(customerId, body);
  }

  @Put('customers/:customerId/quotes/:id')
  updateCustomerQuote(
    @Param('customerId') customerId: string,
    @Param('id') id: string,
    @Body() body: UpsertCustomerQuoteDto,
  ) {
    return this.billing.updateCustomerQuote(customerId, id, body);
  }

  @Delete('customers/:customerId/quotes/:id')
  deleteCustomerQuote(
    @Param('customerId') customerId: string,
    @Param('id') id: string,
  ) {
    return this.billing.deleteCustomerQuote(customerId, id);
  }

  @Post('customers/:customerId/quotes/copy-from-cost')
  copyQuotesFromCost(@Param('customerId') customerId: string) {
    return this.billing.copyDefaultQuotesToCustomer(customerId);
  }

  // ---- 费用账单 / 自动计费 ----
  @Get('statements')
  listStatements(@Query() query: StatementQueryDto) {
    return this.billing.listStatements(query, this.dataScope.ownerWhere(query.ownerId));
  }

  @Get('statements/:id')
  async getStatement(@Param('id') id: string) {
    const res = await this.billing.getStatement(id);
    this.dataScope.assertOwner(res.data.ownerId);
    return res;
  }

  @Post('statements')
  createStatement(@Body() body: CreateStatementDto) {
    this.dataScope.assertOwner(body.ownerId);
    return this.billing.createStatement(body);
  }

  @Post('statements/:id/bind-orders')
  async bindOrders(@Param('id') id: string, @Body() body: BindOrdersDto) {
    await this.assertStatementOwner(id);
    return this.billing.bindOrders(id, body);
  }

  @Delete('statements/:statementId/orders/:bindingId')
  async unbindOrder(
    @Param('statementId') statementId: string,
    @Param('bindingId') bindingId: string,
  ) {
    await this.assertStatementOwner(statementId);
    return this.billing.unbindOrder(statementId, bindingId);
  }

  @Post('statements/:id/calculate')
  async calculate(@Param('id') id: string) {
    await this.assertStatementOwner(id);
    return this.billing.calculateStatement(id);
  }

  @Get('statements/:id/storage-preview')
  async previewStorage(@Param('id') id: string) {
    await this.assertStatementOwner(id);
    return this.billing.previewStorage(id);
  }

  @Post('statements/:id/confirm')
  async confirm(@Param('id') id: string) {
    await this.assertStatementOwner(id);
    return this.billing.confirmStatement(id);
  }

  @Get('billable-orders')
  listBillableOrders(@Query() query: BillableOrderQueryDto) {
    return this.billing.listBillableOrders(query, this.dataScope.ownerWhere(query.ownerId));
  }

  private async assertStatementOwner(id: string) {
    const res = await this.billing.getStatement(id);
    this.dataScope.assertOwner(res.data.ownerId);
  }
}

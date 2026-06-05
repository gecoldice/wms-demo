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
  constructor(private readonly billing: BillingService) {}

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
    return this.billing.listStatements(query);
  }

  @Get('statements/:id')
  getStatement(@Param('id') id: string) {
    return this.billing.getStatement(id);
  }

  @Post('statements')
  createStatement(@Body() body: CreateStatementDto) {
    return this.billing.createStatement(body);
  }

  @Post('statements/:id/bind-orders')
  bindOrders(@Param('id') id: string, @Body() body: BindOrdersDto) {
    return this.billing.bindOrders(id, body);
  }

  @Delete('statements/:statementId/orders/:bindingId')
  unbindOrder(
    @Param('statementId') statementId: string,
    @Param('bindingId') bindingId: string,
  ) {
    return this.billing.unbindOrder(statementId, bindingId);
  }

  @Post('statements/:id/calculate')
  calculate(@Param('id') id: string) {
    return this.billing.calculateStatement(id);
  }

  @Get('statements/:id/storage-preview')
  previewStorage(@Param('id') id: string) {
    return this.billing.previewStorage(id);
  }

  @Post('statements/:id/confirm')
  confirm(@Param('id') id: string) {
    return this.billing.confirmStatement(id);
  }

  @Get('billable-orders')
  listBillableOrders(@Query() query: BillableOrderQueryDto) {
    return this.billing.listBillableOrders(query);
  }
}

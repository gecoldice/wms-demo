import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  CompleteStocktakeDto,
  CountStocktakeDto,
  CreateStocktakeDto,
  StocktakeListQueryDto,
} from './dto/stocktake.dto';
import { StocktakeService } from './stocktake.service';

@Controller('stocktakes')
export class StocktakeController {
  constructor(private readonly stocktakeService: StocktakeService) {}

  @Get()
  list(@Query() query: StocktakeListQueryDto) {
    return this.stocktakeService.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.stocktakeService.get(id);
  }

  @Post()
  create(@Body() body: CreateStocktakeDto) {
    return this.stocktakeService.create(body);
  }

  @Post(':id/freeze')
  freeze(@Param('id') id: string) {
    return this.stocktakeService.freeze(id);
  }

  @Post(':id/count')
  count(@Param('id') id: string, @Body() body: CountStocktakeDto) {
    return this.stocktakeService.count(id, body);
  }

  @Post(':id/complete')
  complete(@Param('id') id: string, @Body() body: CompleteStocktakeDto) {
    return this.stocktakeService.complete(id, body);
  }
}

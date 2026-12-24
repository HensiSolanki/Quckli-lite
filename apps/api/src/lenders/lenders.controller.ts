import { Controller, Get } from '@nestjs/common';
import { LendersService } from './lenders.service';

@Controller('lenders')
export class LendersController {
  constructor(private readonly lenders: LendersService) {}

  @Get()
  findAll() {
    return this.lenders.findAll();
  }
}

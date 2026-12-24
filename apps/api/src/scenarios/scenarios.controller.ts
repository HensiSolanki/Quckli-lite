import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateScenarioDto } from './create-scenario.dto';
import { ScenariosService } from './scenarios.service';
import { UpdateScenarioDto } from './update-scenario.dto';

const scenarioId = new ParseUUIDPipe({
  errorHttpStatusCode: HttpStatus.NOT_FOUND,
});

@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenarios: ScenariosService) {}

  @Post()
  create(@Body() body: CreateScenarioDto) {
    return this.scenarios.create(body);
  }

  @Get()
  findAll() {
    return this.scenarios.findAll();
  }

  @Get(':id')
  findOne(@Param('id', scenarioId) id: string) {
    return this.scenarios.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', scenarioId) id: string, @Body() body: UpdateScenarioDto) {
    return this.scenarios.update(id, body);
  }
}

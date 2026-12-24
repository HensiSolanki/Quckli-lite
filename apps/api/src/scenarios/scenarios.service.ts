import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CalculatorService } from '../calculator/calculator.service';
import type { ClientInput } from '../calculator/calculator';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateScenarioDto } from './create-scenario.dto';
import {
  storedInputs,
  toClientInput,
  toScenarioResponse,
  type ScenarioResponse,
} from './scenario.mapper';
import { UpdateScenarioDto } from './update-scenario.dto';

@Injectable()
export class ScenariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: CalculatorService,
  ) {}

  async create(dto: CreateScenarioDto): Promise<ScenarioResponse> {
    const inputs = toClientInput(dto.inputs);
    const { results } = await this.calculator.calculate(inputs);
    const row = await this.prisma.scenario.create({
      data: {
        name: dto.name,
        inputs: inputs as unknown as Prisma.InputJsonValue,
        results: results as unknown as Prisma.InputJsonValue,
      },
    });
    return toScenarioResponse(row);
  }

  async findAll(): Promise<ScenarioResponse[]> {
    const rows = await this.prisma.scenario.findMany({
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map(toScenarioResponse);
  }

  async findOne(id: string): Promise<ScenarioResponse> {
    return toScenarioResponse(await this.requireScenario(id));
  }

  async update(id: string, dto: UpdateScenarioDto): Promise<ScenarioResponse> {
    if (dto.name === undefined && dto.inputs === undefined) {
      throw new BadRequestException('update must include name or inputs');
    }

    const existing = await this.requireScenario(id);
    const name = dto.name ?? existing.name;
    const inputs: ClientInput = dto.inputs
      ? toClientInput(dto.inputs)
      : storedInputs(existing.inputs);
    const { results } = await this.calculator.calculate(inputs);

    try {
      const row = await this.prisma.scenario.update({
        where: { id },
        data: {
          name,
          inputs: inputs as unknown as Prisma.InputJsonValue,
          results: results as unknown as Prisma.InputJsonValue,
        },
      });
      return toScenarioResponse(row);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`Scenario ${id} was not found`);
      }
      throw error;
    }
  }

  private async requireScenario(id: string) {
    const row = await this.prisma.scenario.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException(`Scenario ${id} was not found`);
    }
    return row;
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiDocument,
  PaginationResponseDto,
  SuccessResponseDto,
  User,
} from '@repo/nest-common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CommonCqrsBus } from '@repo/nest-core';
import {
  CreateCategoryBodyDto,
  CreateCategoryResponseDto,
  GetCategoryResponseDto,
  ListCategoryQueryDto,
  ListCategoryResponseDto,
  UpdateCategoryBodyDto,
  UpdateCategoryResponseDto,
} from './dto';
import {
  CreateCategoryCommand,
  DeleteCategoryCommand,
  UpdateCategoryCommand,
} from './commands';
import { GetCategoryQuery, ListCategoryQuery } from './queries';

@Controller('category')
@ApiBearerAuth()
export class CategoryController {
  constructor(private readonly commonCqrsBus: CommonCqrsBus) {}

  @Post()
  @ApiDocument({
    operation: { operationId: 'createCategory', summary: 'Api createCategory' },
    response: { status: HttpStatus.CREATED, type: CreateCategoryResponseDto },
  })
  async createCategory(
    @User('userId') userId: string,
    @Body() body: CreateCategoryBodyDto,
  ): Promise<CreateCategoryResponseDto> {
    return this.commonCqrsBus.executeCommand(
      new CreateCategoryCommand(userId, body),
    );
  }

  @Get()
  @ApiDocument({
    operation: { operationId: 'listCategory', summary: 'Api listCategory' },
    response: {
      status: HttpStatus.OK,
      type: ListCategoryResponseDto,
      paginationDto: PaginationResponseDto,
    },
  })
  async listCategory(
    @User('userId') userId: string,
    @Query() query: ListCategoryQueryDto,
  ): Promise<PaginationResponseDto<ListCategoryResponseDto>> {
    return this.commonCqrsBus.executeQuery(
      new ListCategoryQuery(userId, query),
    );
  }

  @Get(':id')
  @ApiDocument({
    operation: { operationId: 'getCategory', summary: 'Api getCategory' },
    param: { name: 'id', type: String },
    response: { status: HttpStatus.OK, type: GetCategoryResponseDto },
  })
  async getCategory(
    @User('userId') userId: string,
    @Param('id') id: string,
  ): Promise<GetCategoryResponseDto> {
    return this.commonCqrsBus.executeQuery(new GetCategoryQuery(userId, id));
  }

  @Patch(':id')
  @ApiDocument({
    operation: { operationId: 'updateCategory', summary: 'Api updateCategory' },
    param: { name: 'id', type: String },
    response: { status: HttpStatus.OK, type: UpdateCategoryResponseDto },
  })
  async updateCategory(
    @User('userId') userId: string,
    @Param('id') id: string,
    @Body() body: UpdateCategoryBodyDto,
  ): Promise<UpdateCategoryResponseDto> {
    return this.commonCqrsBus.executeCommand(
      new UpdateCategoryCommand(userId, id, body),
    );
  }

  @Delete(':id')
  @ApiDocument({
    operation: { operationId: 'deleteCategory', summary: 'Api deleteCategory' },
    param: { name: 'id', type: String },
    response: { status: HttpStatus.OK, type: SuccessResponseDto },
  })
  async deleteCategory(
    @User('userId') userId: string,
    @Param('id') id: string,
  ): Promise<SuccessResponseDto> {
    return this.commonCqrsBus.executeCommand(
      new DeleteCategoryCommand(userId, id),
    );
  }
}

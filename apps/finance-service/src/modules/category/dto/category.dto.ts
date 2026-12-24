import { DtoField, PaginationQueryDto } from '@repo/nest-common';
import { PartialType, PickType } from '@nestjs/swagger';

export class BaseCategoryResponseDto {
  @DtoField()
  id: string;

  @DtoField()
  userId: string;

  @DtoField()
  name: string;

  @DtoField()
  parentId: string | null;

  @DtoField()
  createdAt: Date;

  @DtoField()
  updatedAt: Date;
}

// ------------------------- Create category dto -------------------------------
export class CreateCategoryBodyDto {
  @DtoField({
    type: String,
    required: true,
    validated: true,
    description: `category's name`,
    example: 'Cash & Banking',
  })
  name: string;

  @DtoField({
    type: String,
    required: false,
    validated: true,
    description: `optional parent category id`,
  })
  parentId?: string | null;
}

export class CreateCategoryResponseDto extends PickType(
  BaseCategoryResponseDto,
  ['id'],
) {}

// ------------------------- Update category dto -------------------------------
export class UpdateCategoryBodyDto extends PartialType(CreateCategoryBodyDto) {}

export class UpdateCategoryResponseDto extends BaseCategoryResponseDto {}

// ------------------------- List categories dto -------------------------------
export class ListCategoryQueryDto extends PaginationQueryDto {
  @DtoField({
    type: String,
    required: false,
    validated: true,
    description: `filter categories by parent category id`,
  })
  parentId?: string;
}

export class ListCategoryResponseDto extends BaseCategoryResponseDto {}

// ------------------------- Get category dto ----------------------------------
export class GetCategoryResponseDto extends BaseCategoryResponseDto {}

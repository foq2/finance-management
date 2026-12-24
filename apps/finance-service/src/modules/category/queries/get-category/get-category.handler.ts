import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { AppException, ERROR_RESPONSE, toDto } from '@repo/nest-common';
import { CategoryRepository } from '../../../../data-access';
import { GetCategoryResponseDto } from '../../dto';
import { GetCategoryQuery } from './get-category.query';

@QueryHandler(GetCategoryQuery)
export class GetCategoryHandler implements IQueryHandler<GetCategoryQuery> {
  constructor(private readonly categoryRepo: CategoryRepository) {}

  async execute(query: GetCategoryQuery): Promise<GetCategoryResponseDto> {
    const category = await this.categoryRepo.findOne({
      id: query.categoryId,
      userId: query.userId,
    });
    if (!category) {
      throw new AppException(ERROR_RESPONSE.NOT_FOUND('Category'));
    }

    return toDto(GetCategoryResponseDto, {
      ...category,
      parentId: category.parent?.id ?? null,
    });
  }
}

import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PaginationResponseDto, toDto } from '@repo/nest-common';
import { CategoryRepository } from '../../../../data-access';
import { ListCategoryResponseDto } from '../../dto';
import { ListCategoryQuery } from './list-category.query';

@QueryHandler(ListCategoryQuery)
export class ListCategoryHandler implements IQueryHandler<ListCategoryQuery> {
  constructor(private readonly categoryRepo: CategoryRepository) {}

  async execute(
    query: ListCategoryQuery,
  ): Promise<PaginationResponseDto<ListCategoryResponseDto>> {
    const qb = this.categoryRepo
      .createQueryBuilder('c')
      .where({ userId: query.userId })
      .orderBy({ createdAt: 'desc' });

    if (query.parentId) qb.andWhere({ parent: query.parentId });

    const result = await this.categoryRepo.paginate(
      qb,
      query.page,
      query.pageSize,
    );

    return {
      data: result.data.map((category) =>
        toDto(ListCategoryResponseDto, {
          ...category,
          parentId: category.parent?.id ?? null,
        }),
      ),
      pagination: result.pagination,
    };
  }
}

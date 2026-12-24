import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EntityManager } from '@mikro-orm/postgresql';
import {
  AppException,
  ERROR_RESPONSE,
  SuccessResponseDto,
} from '@repo/nest-common';
import { CategoryRepository } from '../../../../data-access';
import { DeleteCategoryCommand } from './delete-category.command';

@CommandHandler(DeleteCategoryCommand)
export class DeleteCategoryHandler
  implements ICommandHandler<DeleteCategoryCommand>
{
  constructor(
    private readonly em: EntityManager,
    private readonly categoryRepo: CategoryRepository,
  ) {}

  async execute(command: DeleteCategoryCommand): Promise<SuccessResponseDto> {
    const category = await this.categoryRepo.findOne({
      id: command.categoryId,
      userId: command.userId,
    });
    if (!category) {
      throw new AppException(ERROR_RESPONSE.NOT_FOUND('Category'));
    }

    const children = await this.categoryRepo.find({
      parent: category.id,
      userId: command.userId,
    });
    for (const child of children) {
      child.parent = null;
    }

    category.deletedAt = new Date();
    await this.em.flush();

    return { success: true };
  }
}

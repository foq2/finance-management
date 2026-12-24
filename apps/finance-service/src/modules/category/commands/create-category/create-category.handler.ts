import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EntityManager } from '@mikro-orm/postgresql';
import { AppException, ERROR_RESPONSE } from '@repo/nest-common';
import { Category, CategoryRepository } from '../../../../data-access';
import { CreateCategoryResponseDto } from '../../dto';
import { CreateCategoryCommand } from './create-category.command';

@CommandHandler(CreateCategoryCommand)
export class CreateCategoryHandler
  implements ICommandHandler<CreateCategoryCommand>
{
  constructor(
    private readonly em: EntityManager,
    private readonly categoryRepo: CategoryRepository,
  ) {}

  async execute(
    command: CreateCategoryCommand,
  ): Promise<CreateCategoryResponseDto> {
    let parent: Category | null = null;
    if (command.parentId) {
      parent = await this.categoryRepo.findOne({
        id: command.parentId,
        userId: command.userId,
      });
      if (!parent) {
        throw new AppException(ERROR_RESPONSE.NOT_FOUND('Category'));
      }
    }

    const category = this.categoryRepo.create({
      userId: command.userId,
      name: command.name,
      parent: parent?.id ?? null,
    });

    await this.em.persist(category).flush();

    return { id: category.id };
  }
}

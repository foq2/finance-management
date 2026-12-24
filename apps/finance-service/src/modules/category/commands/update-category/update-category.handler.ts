import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EntityManager } from '@mikro-orm/postgresql';
import { AppException, ERROR_RESPONSE, toDto } from '@repo/nest-common';
import { CategoryRepository } from '../../../../data-access';
import { UpdateCategoryResponseDto } from '../../dto';
import { UpdateCategoryCommand } from './update-category.command';

@CommandHandler(UpdateCategoryCommand)
export class UpdateCategoryHandler
  implements ICommandHandler<UpdateCategoryCommand>
{
  constructor(
    private readonly em: EntityManager,
    private readonly categoryRepo: CategoryRepository,
  ) {}

  async execute(
    command: UpdateCategoryCommand,
  ): Promise<UpdateCategoryResponseDto> {
    const category = await this.categoryRepo.findOne({
      id: command.categoryId,
      userId: command.userId,
    });
    if (!category) {
      throw new AppException(ERROR_RESPONSE.NOT_FOUND('Category'));
    }

    if (command.parentId !== undefined) {
      if (command.parentId === null || command.parentId === '') {
        category.parent = null;
      } else {
        if (command.parentId === category.id) {
          throw new AppException(ERROR_RESPONSE.CATEGORY_INVALID_PARENT);
        }

        const parent = await this.categoryRepo.findOne({
          id: command.parentId,
          userId: command.userId,
        });
        if (!parent) {
          throw new AppException(ERROR_RESPONSE.NOT_FOUND('Category'));
        }

        // Prevent circular ancestry by walking up from the target parent
        const visited = new Set<string>([category.id]);
        let cursorId: string | undefined = parent.id;
        while (cursorId) {
          if (visited.has(cursorId)) {
            throw new AppException(ERROR_RESPONSE.CATEGORY_INVALID_PARENT);
          }
          visited.add(cursorId);
          const ancestor = await this.categoryRepo.findOne({
            id: cursorId,
            userId: command.userId,
          });
          cursorId = ancestor?.parent?.id;
        }

        category.parent = parent;
      }
    }

    if (command.name !== undefined) category.name = command.name;

    await this.em.flush();

    return toDto(UpdateCategoryResponseDto, {
      ...category,
      parentId: category.parent?.id ?? null,
    });
  }
}

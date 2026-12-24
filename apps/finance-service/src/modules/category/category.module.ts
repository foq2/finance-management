import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Category } from '../../data-access';
import { CategoryController } from './category.controller';
import {
  CreateCategoryHandler,
  DeleteCategoryHandler,
  UpdateCategoryHandler,
} from './commands';
import { GetCategoryHandler, ListCategoryHandler } from './queries';

@Module({
  imports: [MikroOrmModule.forFeature([Category])],
  controllers: [CategoryController],
  providers: [
    CreateCategoryHandler,
    UpdateCategoryHandler,
    DeleteCategoryHandler,
    ListCategoryHandler,
    GetCategoryHandler,
  ],
})
export class CategoryModule {}
